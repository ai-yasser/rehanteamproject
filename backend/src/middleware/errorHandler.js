function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, req, res, _next) {
  const status = err.statusCode || err.status || 500;
  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate record already exists.' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier format.' });
  }
  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[SafeGuard Error]', err);
  }
  res.status(status).json({ error: err.message || 'Internal server error.' });
}

module.exports = { notFoundHandler, errorHandler };
