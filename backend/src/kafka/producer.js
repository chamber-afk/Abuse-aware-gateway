const { kafka, TOPICS } = require("../config/kafka");
const logger = require("../config/logger");

let producer = null;
let connected = false;

async function connectProducer() {
  if (connected) return;

  producer = kafka.producer({
    retry: { retries: 5 },
    maxInFlightRequests: 1,
  });

  await producer.connect();
  connected = true;
  logger.info("Kafka producer: connected");
}

async function disconnectProducer() {
  if (producer && connected) {
    await producer.disconnect();
    connected = false;
    logger.info("Kafka producer: disconnected");
  }
}

async function publishAccessLog(logEntry) {
  if (!connected) {
    try {
      await connectProducer();
    } catch (err) {
      logger.error(
        "Kafka producer: failed to connect, dropping log:",
        err.message,
      );
      return;
    }
  }

  try {
    await producer.send({
      topic: TOPICS.ACCESS_LOGS,
      messages: [
        {
          key: logEntry.ip,
          value: JSON.stringify(logEntry),
          timestamp: String(logEntry.timestamp),
        },
      ],
    });
  } catch (err) {
    logger.error("Kafka producer: failed to send message:", err.message);
  }
}

module.exports = { connectProducer, disconnectProducer, publishAccessLog };
