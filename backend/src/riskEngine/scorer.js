const { getRedisClient } = require("../config/redis");
const logger = require("../config/logger");

const WEIGHTS = {
  LOGIN_FAILURES: 40,
  UA_CHANGES: 20,
  ENDPOINT_SCATTER: 15,
  REQUEST_SPIKE: 20,
  BLOCK_RATE: 15,
};

const RISK_TTL_SECONDS = 3600;

async function computeRiskScore(ip, logs) {
  if (!logs || logs.length === 0) return 0;

  const redis = await getRedisClient();
  const key = `risk:score:ip:${ip}`;

  const existing = await redis.hGetAll(key);
  let currentScore = parseFloat(existing.score || "0");
  let totalLoginFails = parseInt(existing.totalLoginFails || "0", 10);
  let totalLoginAttempts = parseInt(existing.totalLoginAttempts || "0", 10);

  const loginAttempts = logs.filter(
    (l) => l.endpoint === "/api/auth/login" && l.method === "POST",
  );

  const loginFailures = logs.filter(
    (l) =>
      l.endpoint === "/api/auth/login" &&
      l.method === "POST" &&
      (l.statusCode === 401 || l.statusCode === 429),
  );

  totalLoginFails += loginFailures.length;
  totalLoginAttempts += loginAttempts.length;

  let loginPenalty = 0;
  if (totalLoginAttempts > 0) {
    const cumulativeFailureRate = totalLoginFails / totalLoginAttempts;

    if (totalLoginAttempts >= 3 && cumulativeFailureRate > 0.5) {
      loginPenalty = Math.round(cumulativeFailureRate * WEIGHTS.LOGIN_FAILURES);
    } else if (loginFailures.length >= 5) {
      loginPenalty = 20;
    } else if (loginFailures.length >= 3) {
      loginPenalty = 10;
    }
  }

  const uniqueUserAgents = new Set(logs.map((l) => l.userAgent)).size;
  let uaPenalty = 0;
  if (uniqueUserAgents > 3) {
    uaPenalty = Math.min(WEIGHTS.UA_CHANGES, (uniqueUserAgents - 1) * 5);
  } else if (uniqueUserAgents === 3) {
    uaPenalty = 8;
  }

  const uniqueEndpoints = new Set(logs.map((l) => l.endpoint)).size;
  let scatterPenalty = 0;
  if (uniqueEndpoints > 8) {
    scatterPenalty = WEIGHTS.ENDPOINT_SCATTER;
  } else if (uniqueEndpoints > 5) {
    scatterPenalty = 8;
  }

  const now = Date.now();
  const fiveSecsAgo = now - 5000;
  const recentLogs = logs.filter((l) => l.timestamp >= fiveSecsAgo);
  let spikePenalty = 0;
  if (recentLogs.length > 20) {
    spikePenalty = WEIGHTS.REQUEST_SPIKE;
  } else if (recentLogs.length > 10) {
    spikePenalty = 10;
  }

  const blockedRequests = logs.filter((l) => l.decision === "block");
  let blockPenalty = 0;
  if (blockedRequests.length > 0) {
    const blockRate = blockedRequests.length / logs.length;
    blockPenalty = Math.round(blockRate * WEIGHTS.BLOCK_RATE);
  }

  const batchPenalty =
    loginPenalty + uaPenalty + scatterPenalty + spikePenalty + blockPenalty;

  const decayAmount = batchPenalty === 0 ? 5 : 0;

  const newScore = Math.min(
    100,
    Math.max(0, currentScore + batchPenalty - decayAmount),
  );

  await redis.hSet(key, {
    score: newScore.toFixed(2),
    previousScore: currentScore.toFixed(2),
    batchPenalty: batchPenalty.toString(),
    loginPenalty: loginPenalty.toString(),
    uaPenalty: uaPenalty.toString(),
    scatterPenalty: scatterPenalty.toString(),
    spikePenalty: spikePenalty.toString(),
    blockPenalty: blockPenalty.toString(),

    totalLoginFails: totalLoginFails.toString(),
    totalLoginAttempts: totalLoginAttempts.toString(),
    batchLoginFails: loginFailures.length.toString(),
    batchLoginAttempts: loginAttempts.length.toString(),

    uniqueUAs: uniqueUserAgents.toString(),
    uniqueEndpoints: uniqueEndpoints.toString(),
    requestsInBatch: logs.length.toString(),
    lastUpdated: new Date().toISOString(),
  });

  await redis.expire(key, RISK_TTL_SECONDS);

  logger.info(
    `[Risk Engine] ${ip} | ` +
      `score: ${currentScore.toFixed(0)}→${newScore.toFixed(0)} | ` +
      `batch: ${logs.length} msgs | ` +
      `loginFails(batch): ${loginFailures.length} | ` +
      `loginFails(total): ${totalLoginFails} | ` +
      `penalty: +${batchPenalty} | ` +
      `decay: -${decayAmount}`,
  );

  return newScore;
}

async function getRiskScore(ip) {
  try {
    const redis = await getRedisClient();
    const data = await redis.hGetAll(`risk:score:ip:${ip}`);

    if (!data || Object.keys(data).length === 0) {
      return { score: 0, exists: false };
    }

    return {
      score: parseFloat(data.score || "0"),
      totalLoginFails: parseInt(data.totalLoginFails || "0", 10),
      totalLoginAttempts: parseInt(data.totalLoginAttempts || "0", 10),
      batchLoginFails: parseInt(data.batchLoginFails || "0", 10),
      uniqueUAs: parseInt(data.uniqueUAs || "0", 10),
      uniqueEndpoints: parseInt(data.uniqueEndpoints || "0", 10),
      batchPenalty: parseInt(data.batchPenalty || "0", 10),
      lastUpdated: data.lastUpdated || null,
      exists: true,
    };
  } catch (err) {
    logger.error("getRiskScore error:", err.message);
    return { score: 0, exists: false };
  }
}

module.exports = { computeRiskScore, getRiskScore };
