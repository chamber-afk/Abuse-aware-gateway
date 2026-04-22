const { getRedisClient } = require("../config/redis");
const logger = require("../config/logger");

const TOKEN_BUCKET_SCRIPT = `
  local key        = KEYS[1]
  local now        = tonumber(ARGV[1])
  local capacity   = tonumber(ARGV[2])
  local refillRate = tonumber(ARGV[3])
  local ttl        = tonumber(ARGV[4])

  local data       = redis.call('HMGET', key, 'tokens', 'lastRefill')
  local tokens     = tonumber(data[1])
  local lastRefill = tonumber(data[2])

  if tokens == nil then
    tokens     = capacity
    lastRefill = now
  end

  local elapsedSeconds = (now - lastRefill) / 1000
  local tokensToAdd    = elapsedSeconds * refillRate
  tokens = math.min(capacity, tokens + tokensToAdd)

  if tokens < 1 then
    redis.call('HMSET', key, 'tokens', tokens, 'lastRefill', now)
    redis.call('EXPIRE', key, ttl)
    return 0
  end

  tokens = tokens - 1
  redis.call('HMSET', key, 'tokens', tokens, 'lastRefill', now)
  redis.call('EXPIRE', key, ttl)

  return 1
`;

function tokenBucket(options = {}) {
  const { capacity = 20, refillRate = 5, keyPrefix = "rl:tb" } = options;

  const ttlSeconds = Math.ceil(capacity / refillRate) * 2;

  return async function tokenBucketMiddleware(req, res, next) {
    // ── FEATURE 7 CHANGE: read adaptive limits from risk engine ───────
    const effectiveCapacity = req.adaptiveLimits?.burstMax ?? capacity;
    const effectiveRefillRate = req.adaptiveLimits?.refillRate ?? refillRate;

    let redis;
    try {
      redis = await getRedisClient();
    } catch (err) {
      logger.error(
        "Token bucket: Redis unavailable, failing open:",
        err.message,
      );
      return next();
    }

    const key = `${keyPrefix}:ip:${req.clientIp}`;

    let result;
    try {
      result = await redis.eval(TOKEN_BUCKET_SCRIPT, {
        keys: [key],
        arguments: [
          String(req.requestTime),
          String(effectiveCapacity), // ← adaptive
          String(effectiveRefillRate), // ← adaptive
          String(ttlSeconds),
        ],
      });
    } catch (err) {
      logger.error("Token bucket eval error:", err.message);
      return next();
    }

    if (result === 0) {
      return res.status(429).json({
        success: false,
        error: "Too Many Requests",
        reason: "burst_limit_exceeded",
        message: `Burst limit exceeded. Tokens refill at ${effectiveRefillRate} per second.`,
      });
    }

    next();
  };
}

module.exports = tokenBucket;
