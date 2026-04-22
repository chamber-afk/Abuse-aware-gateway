const app    = require('./app');
const config = require('./config');
const logger = require('./config/logger');
const { getRedisClient, disconnectRedis }     = require('./config/redis');
const { connectProducer, disconnectProducer } = require('./kafka/producer');
const { startConsumer, stopConsumer }         = require('./riskEngine/consumer');

async function startServer() {
  // Redis
  try {
    await getRedisClient();
    logger.info('Redis: connected');
  } catch (err) {
    logger.error('Redis connection failed:', err.message);
    process.exit(1);
  }

  // Kafka producer
  try {
    await connectProducer();
    logger.info('Kafka producer: connected');
  } catch (err) {
    logger.warn('Kafka producer unavailable:', err.message);
  }

  // Risk engine consumer
  try {
    await startConsumer();
    logger.info('Risk engine: consumer started');
  } catch (err) {
    logger.warn('Risk engine consumer unavailable:', err.message);
  }

  const server = app.listen(config.port, () => {
    logger.info(`
  ┌──────────────────────────────────────┐
  │   Abuse-Aware Gateway                │
  │   http://localhost:${config.port}            │
  │   Environment: ${config.nodeEnv.padEnd(20)}│
  └──────────────────────────────────────┘
    `);
  });

  async function shutdown(signal) {
    logger.info(`\n${signal} received. Shutting down...`);
    server.close(async () => {
      await stopConsumer();
      await disconnectProducer();
      await disconnectRedis();
      logger.info('Shutdown complete');
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
}

startServer().catch(err => {
  logger.error('Startup failed:', err);
  process.exit(1);
});