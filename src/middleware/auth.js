import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from '../errors/ApiError.js';

export function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(ApiError.unauthorized('AUTH_REQUIRED', 'Требуется заголовок Authorization: Bearer <token>'));
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
    return next();
  } catch {
    return next(ApiError.unauthorized('INVALID_TOKEN', 'Токен недействителен или истёк'));
  }
}
