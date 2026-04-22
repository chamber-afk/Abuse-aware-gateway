const cache = require("../cache/lru");

async function extractClient(req, res, next) {
  const forwarded = req.headers["x-forwarded-for"];
  let rawIp = forwarded
    ? forwarded.split(",")[0].trim()
    : req.socket.remoteAddress || "unknown";

  if (rawIp === "::1") rawIp = "127.0.0.1";
  if (rawIp.startsWith("::ffff:")) rawIp = rawIp.slice(7);

  req.clientIp = rawIp;

  req.apiKey = req.headers["x-api-key"] || "anonymous";
  req.userAgent = req.headers["user-agent"] || "unknown";
  req.requestTime = Date.now();

  const profileKey = `profile:${req.clientIp}`;

  req.clientProfile = await cache.getOrFetch(
    profileKey,
    async () => {
      return {
        riskScore: 0,
        isKnownAbuser: false,
        firstSeen: new Date().toISOString(),
      };
    },
    { ttlMs: 10_000 },
  );

  next();
}

module.exports = extractClient;
