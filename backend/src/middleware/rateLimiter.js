const extractClient = require("./extractClient");
const slidingWindow = require("./slidingWindow");
const tokenBucket = require("./tokenBucket");
const riskCheck = require("./riskCheck");

const defaultLimits = {
  window: slidingWindow({
    windowMs: 60_000,
    maxRequests: 60,
  }),
  burst: tokenBucket({
    capacity: 20,
    refillRate: 5,
  }),
};

const loginLimits = {
  window: slidingWindow({
    windowMs: 60_000,
    maxRequests: 10,
    keyPrefix: "rl:sw:login", 
  }),
  burst: tokenBucket({
    capacity: 5,
    refillRate: 0.5,  
    keyPrefix: "rl:tb:login",
  }),
};


module.exports = {
  defaultRateLimit: [
    extractClient,
    riskCheck,
    defaultLimits.burst,
    defaultLimits.window,
  ],

  loginRateLimit: [
    extractClient,
    riskCheck,
    loginLimits.burst,
    loginLimits.window,
  ],
};
