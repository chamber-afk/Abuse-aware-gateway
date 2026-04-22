const { kafka, TOPICS } = require("../config/kafka");
const { computeRiskScore } = require("./scorer");
const logger = require("../config/logger");

const ipBuffer = new Map();
const FLUSH_INTERVAL_MS = 2000;

let consumer = null;
let flushTimer = null;
let running = false;

async function flushBuffer() {
  if (ipBuffer.size === 0) return;

  const ipsToProcess = new Map(ipBuffer);
  ipBuffer.clear();

  logger.info(
    `[Risk Engine] Flushing buffer: ${ipsToProcess.size} IPs to score`,
  );

  const promises = [];
  for (const [ip, logs] of ipsToProcess) {
    promises.push(
      computeRiskScore(ip, logs).catch((err) => {
        logger.error(`[Risk Engine] Failed to score ${ip}:`, err.message);
      }),
    );
  }

  await Promise.all(promises);
}

async function startConsumer() {
  if (running) return;
  running = true;

  consumer = kafka.consumer({
    groupId: "risk-engine-group",
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
  });

  await consumer.connect();
  logger.info("[Risk Engine] Consumer connected to Kafka");

  await consumer.subscribe({
    topic: TOPICS.ACCESS_LOGS,
    fromBeginning: false,
  });

  flushTimer = setInterval(flushBuffer, FLUSH_INTERVAL_MS);

  await consumer.run({
    eachBatchAutoResolve: true,

    eachBatch: async ({ batch, resolveOffset, heartbeat, isRunning }) => {
      for (const message of batch.messages) {
        if (!isRunning()) break;

        let logEntry;
        try {
          logEntry = JSON.parse(message.value.toString());
        } catch (err) {
          logger.error("[Risk Engine] Failed to parse message:", err.message);
          resolveOffset(message.offset);
          continue;
        }

        const ip = logEntry.ip || "unknown";
        if (!ipBuffer.has(ip)) {
          ipBuffer.set(ip, []);
        }
        ipBuffer.get(ip).push(logEntry);

        resolveOffset(message.offset);
        await heartbeat();
      }
    },
  });
}

async function stopConsumer() {
  running = false;

  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }

  await flushBuffer();

  if (consumer) {
    await consumer.disconnect();
    logger.info("[Risk Engine] Consumer disconnected");
  }
}

module.exports = { startConsumer, stopConsumer };
