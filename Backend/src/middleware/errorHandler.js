/**
 * Central Express error handler.
 * Returns structured JSON errors and avoids leaking secrets or stack traces.
 */
export function errorHandler(err, _req, res, _next) {
  let status = err?.status || err?.statusCode || 500;
  let message = err?.message || 'Internal server error';
  let code = err?.code || 'INTERNAL_ERROR';

  if (err?.code === 'LIMIT_FILE_SIZE') {
    status = 413;
    message = 'Uploaded file exceeds the maximum allowed size.';
    code = 'FILE_TOO_LARGE';
  } else if (err?.code === 'LIMIT_FILE_COUNT') {
    status = 400;
    message = 'You can upload at most 10 files at once.';
    code = 'TOO_MANY_FILES';
  } else if (err?.name === 'ZodError') {
    status = 400;
    message = err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
    code = 'VALIDATION_ERROR';
  } else if (err?.name === 'OpenRouterAuthError' || status === 401) {
    status = 502;
    message = 'OpenRouter authentication failed. Verify OPENROUTER_API_KEY in Backend/.env.';
    code = 'AI_AUTH_ERROR';
  } else if (err?.name === 'OpenRouterRateLimitError') {
    status = 429;
    message = 'OpenRouter rate limit reached. Please retry in a few seconds.';
    code = 'AI_RATE_LIMIT';
  }

  if (status >= 500 && process.env.NODE_ENV === 'production') {
    message = code === 'AI_NOT_CONFIGURED' || code === 'AI_AUTH_ERROR' ? message : 'An unexpected server error occurred.';
  }

  res.status(status).json({ error: message, code });
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found.', code: 'NOT_FOUND' });
}
