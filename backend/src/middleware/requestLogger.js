const { publishAccessLog } = require("../kafka/producer");
const logger = require("../config/logger");

const DECISIONS = {
  ALLOW: "allow",
  THROTTLE: "throttle",
  BLOCK: "block",
};

function createLogger(decision = DECISIONS.ALLOW) {
  return function requestLoggerMiddleware(req, res, next) {
    const originalJson = res.json.bind(res);

    res.json = function (body) {
      const isBlocked = res.statusCode === 429 || res.statusCode === 403;

      const logEntry = {
        ip: req.clientIp || req.socket.remoteAddress || "unknown",
        apiKey: req.apiKey || "anonymous",
        userAgent: req.userAgent || "unknown",

        method: req.method,

        endpoint: req.originalUrl.split("?")[0], 

        decision: isBlocked ? DECISIONS.BLOCK : decision,
        reason: body?.reason || null,
        statusCode: res.statusCode,
        latencyMs: req.requestTime ? Date.now() - req.requestTime : 0,
        timestamp: req.requestTime || Date.now(),
        timestampIso: new Date(req.requestTime || Date.now()).toISOString(),
      };

      publishAccessLog(logEntry).catch((err) => {
        logger.error("Failed to publish access log:", err);
      });

      return originalJson(body);
    };

    next();
  };
}

module.exports = { createLogger, DECISIONS };
