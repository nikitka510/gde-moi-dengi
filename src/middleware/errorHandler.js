import { ApiError } from '../errors/ApiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Маршрут ${req.method} ${req.originalUrl} не найден`,
    },
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Тело запроса содержит некорректный JSON',
      },
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Размер тела запроса превышает допустимый лимит',
      },
    });
  }

  const status = err instanceof ApiError ? err.status : 500;
  const code = err instanceof ApiError ? err.code : 'INTERNAL_ERROR';
  const message = err instanceof ApiError ? err.message : 'Внутренняя ошибка сервера';

  if (status >= 500) {
    console.error(err);
  }

  const payload = {
    error: {
      code,
      message,
    },
  };

  if (err instanceof ApiError && err.details !== undefined) {
    payload.error.details = err.details;
  }

  return res.status(status).json(payload);
}
