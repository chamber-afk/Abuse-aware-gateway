const { Kafka, logLevel } = require("kafkajs");

const kafka = new Kafka({
  clientId: "abuse-aware-gateway",
  brokers: [process.env.KAFKA_BROKER || "localhost:9092"],

  logLevel: logLevel.WARN,

  connectionTimeout: 3000,

  retry: {
    initialRetryTime: 300,
    retries: 10,
  },
});

const TOPICS = {
  ACCESS_LOGS: "gateway-access-logs",
};

module.exports = { kafka, TOPICS };
