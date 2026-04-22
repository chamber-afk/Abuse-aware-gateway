const { getRedisClient } = require("../config/redis");
const logger = require("../config/logger");

const SLIDING_WINDOW_SCRIPT = `
  local key        = KEYS[1]
  local now        = tonumber(ARGV[1])
  local windowMs   = tonumber(ARGV[2])
  local maxReqs    = tonumber(ARGV[3])
  local reqId      = ARGV[4]
  local windowStart = now - windowMs

  redis.call('ZREMRANGEBYSCORE', key, 0, windowStart)

  local count = redis.call('ZCARD', key)

  if count >= maxReqs then
    return -1
  end

  redis.call('ZADD', key, now, reqId)
  redis.call('PEXPIRE', key, windowMs)

  return count + 1
`;

function slidingWindow(options = {}) {
  const { windowMs = 60_000, maxRequests = 60, keyPrefix = "rl:sw" } = options;

  return async function slidingWindowMiddleware(req, res, next) {
    // ── FEATURE 7 CHANGE: read adaptive limit if risk engine set one ──
    // If riskCheck middleware ran before us, it attached req.adaptiveLimits.
    // Use that tighter limit. Otherwise fall back to what was passed
    // to the factory function (the default).
    const effectiveMax = req.adaptiveLimits?.windowMax ?? maxRequests;

    let redis;
    try {
      redis = await getRedisClient();
    } catch (err) {
      logger.error(
        "Sliding window: Redis unavailable, failing open:",
        err.message,
      );
      return next();
    }

    const key = `${keyPrefix}:ip:${req.clientIp}`;
    const reqId = `${req.requestTime}-${Math.random().toString(36).slice(2, 7)}`;

    let result;
    try {
      result = await redis.eval(SLIDING_WINDOW_SCRIPT, {
        keys: [key],
        arguments: [
          String(req.requestTime),
          String(windowMs),
          String(effectiveMax), // ← uses adaptive limit now
          reqId,
        ],
      });
    } catch (err) {
      logger.error("Sliding window eval error:", err.message);
      return next();
    }

    res.setHeader("X-RateLimit-Limit", effectiveMax);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, effectiveMax - result));
    res.setHeader("X-RateLimit-Window", `${windowMs / 1000}s`);

    if (result === -1) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return res.status(429).json({
        success: false,
        error: "Too Many Requests",
        reason: "sliding_window_exceeded",
        message: `You have exceeded ${effectiveMax} requests per ${windowMs / 1000} seconds.`,
        retryAfter: Math.ceil(windowMs / 1000),
      });
    }

    req.rateLimitCount = result;
    next();
  };
}

module.exports = slidingWindow;
