const { getRiskScore } = require("../riskEngine/scorer");
const {
  getLimitsForScore,
  getTierName,
} = require("../riskEngine/adaptiveLimits");
const { getRedisClient } = require("../config/redis");
const logger = require("../config/logger");

const HARD_BLOCK_TTL_SECONDS = 600;

async function riskCheck(req, res, next) {
  try {
    const ip = req.clientIp;
    const redis = await getRedisClient();

    const blockKey = `block:ip:${ip}`;
    const isHardBlocked = await redis.get(blockKey);

    if (isHardBlocked) {
      const cache = require("../cache/lru");
      let score = 100;
      try {
        const riskData =
          cache && typeof cache.getOrFetch === "function"
            ? await cache.getOrFetch(`risk:${ip}`, () => getRiskScore(ip), {
                ttlMs: 3_000,
              })
            : await getRiskScore(ip);
        score = riskData?.score ?? 100;
      } catch {
      }

      const tier = getTierName(score);
      res.setHeader("X-Risk-Score", score.toFixed(0));
      res.setHeader("X-Risk-Tier", tier);

      const ttl = await redis.ttl(blockKey);
      return res.status(403).json({
        success: false,
        error: "Forbidden",
        reason: "ip_hard_blocked",
        message: "Your IP has been blocked due to abusive behaviour.",
        unblocksIn: `${ttl} seconds`,
      });
    }

    const cache = require("../cache/lru");

    let riskData;
    if (cache && typeof cache.getOrFetch === "function") {
      riskData = await cache.getOrFetch(`risk:${ip}`, () => getRiskScore(ip), {
        ttlMs: 3_000,
      });
    } else {
      logger.warn(
        "[riskCheck] cache.getOrFetch unavailable, reading Redis directly",
      );
      riskData = await getRiskScore(ip);
    }

    const score = riskData?.score || 0;
    const limits = getLimitsForScore(score);

    req.riskScore = score;
    req.riskTier = getTierName(score);
    req.adaptiveLimits = limits;

    res.setHeader("X-Risk-Score", score.toFixed(0));
    res.setHeader("X-Risk-Tier", limits.name);

    if (limits.hardBlock) {
      await redis.set(blockKey, "1", { EX: HARD_BLOCK_TTL_SECONDS });

      if (typeof cache.delete === "function") {
        cache.delete(`risk:${ip}`);
      }

      logger.info(
        `[Gateway] HARD BLOCK applied to ${ip} ` +
          `(score: ${score}, expires in ${HARD_BLOCK_TTL_SECONDS}s)`,
      );

      return res.status(403).json({
        success: false,
        error: "Forbidden",
        reason: "critical_risk_score",
        message: "Your IP has been blocked due to abusive behaviour.",
        unblocksIn: `${HARD_BLOCK_TTL_SECONDS} seconds`,
      });
    }

    if (limits.throttleMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, limits.throttleMs));
    }

    next();
  } catch (err) {
    logger.error("[riskCheck] Error:", err.message);
    req.riskScore = 0;
    req.riskTier = "normal";
    req.adaptiveLimits = getLimitsForScore(0);
    next();
  }
}

module.exports = riskCheck;
