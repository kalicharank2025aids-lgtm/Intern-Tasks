import logger from "../config/logger.js";

export default function requestLogger(req, res, next) {
  const startedAt = Date.now();
  res.on("finish", () => {
    const context = {
      method: req.method,
      endpoint: req.originalUrl,
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
      userId: req.user?._id?.toString(),
    };
    (res.statusCode >= 500 ? logger.error : logger.info)("http_request", context);
  });
  next();
}
