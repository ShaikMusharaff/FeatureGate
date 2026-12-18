export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const databaseUnavailable = /Mongo(?:ose)?(?:ServerSelection|Network|Timeout)/i.test(error.name ?? "") ||
    error.codeName === "HostUnreachable" ||
    error.codeName === "ShutdownInProgress";
  const status = databaseUnavailable
    ? 503
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;
  const message = status === 500
    ? "Internal server error"
    : status === 503 && databaseUnavailable
      ? "Database is temporarily unavailable"
      : error.message || "Request failed";

  if (status === 500 && process.env.NODE_ENV !== "test") {
    console.error("Unhandled request error", error.name || "Error");
  }

  return res.status(status).json({ error: { message } });
}
