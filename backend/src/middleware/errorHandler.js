function errorHandler(err, req, res, next) {
  console.error('Error:', err?.message, err?.stack);
  const statusCode = err?.statusCode || 500;
  const message = statusCode < 500 ? err?.message : 'Erro interno do servidor.';
  res.status(statusCode).json({ success: false, error: message });
}

module.exports = { errorHandler };