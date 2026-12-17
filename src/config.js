import 'dotenv/config';

const fallbackSecret = 'dev-secret-change-me';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT || '4000', 10),
  jwtSecret: process.env.JWT_SECRET || fallbackSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
};

if (config.nodeEnv === 'production' && config.jwtSecret === fallbackSecret) {
  throw new Error('JWT_SECRET должен быть задан в переменных окружения в production');
}
