const { createLogger, format, transports } = require("winston");
const { combine, timestamp, json, colorize, printf, errors } = format;

const isDev = process.env.NODE_ENV !== "production";

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: "HH:mm:ss" }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack, ...meta }) => {
    // Print extra fields if they exist
    const extras = Object.keys(meta).length ? " " + JSON.stringify(meta) : "";
    return `${timestamp} [${level}] ${message}${extras}${stack ? "\n" + stack : ""}`;
  }),
);

const prodFormat = combine(timestamp(), errors({ stack: true }), json());

const logger = createLogger({
  level: isDev ? "debug" : "warn",

  format: isDev ? devFormat : prodFormat,

  defaultMeta: { service: "abuse-aware-gateway" },

  transports: [
    new transports.Console(),
  ],
});

module.exports = logger;
