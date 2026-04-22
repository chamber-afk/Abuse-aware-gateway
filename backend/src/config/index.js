require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
};

if (!config.port) {
  throw new Error('PORT is required in .env');
}

module.exports = config;