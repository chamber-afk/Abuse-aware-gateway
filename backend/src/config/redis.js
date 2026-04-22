const { createClient } = require("redis");
const logger = require("./logger");

let client = null;
let isConnected = false;

async function getRedisClient() {
  if (client && isConnected) {
    return client;
  }

  client = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",

    socket: {
      connectTimeout: 5000,

      reconnectStrategy: (retries) => {
        if (retries > 10) {
          logger.error("Redis: too many reconnection attempts, giving up");
          return false;
        }
        const delay = Math.min(retries * 100, 3000);
        logger.info(`Redis: reconnecting in ${delay}ms (attempt ${retries})`);
        return delay;
      },
    },
  });

  client.on("connect", () => {
    logger.info("Redis: connecting...");
  });

  client.on("ready", () => {
    isConnected = true;
    logger.info("Redis: ready and accepting commands");
  });

  client.on("error", (err) => {
    isConnected = false;
    logger.error("Redis error:", err.message);
  });

  client.on("end", () => {
    isConnected = false;
    logger.info("Redis: connection closed");
  });

  client.on("reconnecting", () => {
    logger.info("Redis: attempting to reconnect...");
  });

  await client.connect();

  return client;
}

async function disconnectRedis() {
  if (client) {
    await client.quit();
    client = null;
    isConnected = false;
    logger.info("Redis: disconnected gracefully");
  }
}

async function pingRedis() {
  try {
    const result = await client.ping();
    return result === "PONG";
  } catch {
    return false;
  }
}

module.exports = { getRedisClient, disconnectRedis, pingRedis };
