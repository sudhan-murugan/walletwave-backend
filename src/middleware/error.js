// Runs when no route matched the request.
function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Central error handler. Express recognises it by its FOUR parameters, so `next`
// must stay even though it is only used in one case.
function errorHandler(err, req, res, next) {
  // The response has already started, so let Express close the connection.
  if (res.headersSent) return next(err);

  const status = err.status || 500;
  if (status >= 500) console.error(err);

  // Never leak internal details of an unexpected error to the client.
  res.status(status).json({ message: status >= 500 ? 'Internal server error' : err.message });
}

module.exports = { notFound, errorHandler };
