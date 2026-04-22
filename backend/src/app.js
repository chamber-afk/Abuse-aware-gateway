const express = require("express");
const apiRoutes = require("./routes");
const { pingRedis } = require("./config/redis");
const { defaultRateLimit } = require("./middleware/rateLimiter");
const { createLogger } = require("./middleware/requestLogger");
const cache = require("./cache/lru");
const { getRiskScore } = require("./riskEngine/scorer");
const { getTierName } = require("./riskEngine/adaptiveLimits");
const { getRedisClient } = require("./config/redis");
const logger = require("./config/logger");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/health", async (req, res) => {
  const redisAlive = await pingRedis();
  res.status(redisAlive ? 200 : 503).json({
    status: redisAlive ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    dependencies: { redis: redisAlive ? "ok" : "unreachable" },
  });
});

app.get("/internal/cache-stats", (req, res) => {
  res.json({ cache: cache.getStats(), timestamp: new Date().toISOString() });
});


app.get("/internal/risk/:ip", async (req, res) => {
  const ip = req.params.ip;
  const riskData = await getRiskScore(ip);
  res.json({
    ip,
    score: riskData.score,
    tier: getTierName(riskData.score),
    totalLoginFails: riskData.totalLoginFails,
    totalLoginAttempts: riskData.totalLoginAttempts,
    batchLoginFails: riskData.batchLoginFails,
    uniqueUAs: riskData.uniqueUAs,
    uniqueEndpoints: riskData.uniqueEndpoints,
    batchPenalty: riskData.batchPenalty,
    lastUpdated: riskData.lastUpdated,
    exists: riskData.exists,
    timestamp: new Date().toISOString(),
  });
});

app.get("/internal/block/:ip", async (req, res) => {
  const redis = await getRedisClient();
  const blockKey = `block:ip:${req.params.ip}`;
  const blocked = await redis.get(blockKey);
  const ttl = blocked ? await redis.ttl(blockKey) : 0;

  res.json({
    ip: req.params.ip,
    blocked: !!blocked,
    unblocksIn: ttl > 0 ? `${ttl} seconds` : null,
    timestamp: new Date().toISOString(),
  });
});

app.delete("/internal/block/:ip", async (req, res) => {
  const redis = await getRedisClient();
  const blockKey = `block:ip:${req.params.ip}`;
  await redis.del(blockKey);
  cache.delete(`risk:${req.params.ip}`);

  logger.info(`[Gateway] Manual unblock: ${req.params.ip}`);
  res.json({
    success: true,
    message: `${req.params.ip} has been unblocked`,
    timestamp: new Date().toISOString(),
  });
});

app.delete("/internal/risk/:ip", async (req, res) => {
  const ip = req.params.ip;
  const redis = await getRedisClient();
  const keysToDelete = [
    `block:ip:${ip}`,
    `risk:score:ip:${ip}`,
    `rl:sw:ip:${ip}`,
    `rl:sw:login:ip:${ip}`,
    `rl:tb:ip:${ip}`,
    `rl:tb:login:ip:${ip}`,
  ];

  const deleted = await redis.del(keysToDelete);

  // Clear LRU cache entries
  cache.delete(`risk:${ip}`);
  cache.delete(`profile:${ip}`);

  logger.info(`[Gateway] Full reset for ${ip}: ${deleted} Redis keys deleted`);
  res.json({
    success: true,
    message: `All state for ${ip} has been reset (${deleted} keys)`,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", createLogger("allow"), defaultRateLimit, apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Not Found", path: req.originalUrl });
});

app.use((err, req, res, next) => {
  logger.error("Unhandled error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
  });
});

module.exports = app;
