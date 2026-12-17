import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { config } from '../config.js';
import { ApiError } from '../errors/ApiError.js';

const SALT_ROUNDS = 10;

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  };
}

export function issueToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

export async function signup({ email, name, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw ApiError.conflict('EMAIL_TAKEN', 'Пользователь с таким email уже зарегистрирован');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name: name.trim(),
      passwordHash,
    },
  });

  return { token: issueToken(user), user: publicUser(user) };
}

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  // Одинаковый ответ для «нет пользователя» и «неверный пароль» — не раскрываем существование аккаунта.
  const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Неверный email или пароль');
  }

  return { token: issueToken(user), user: publicUser(user) };
}

export async function getUserProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      _count: {
        select: { transactions: true, categories: true, accounts: true },
      },
    },
  });

  if (!user) {
    throw ApiError.unauthorized('USER_NOT_FOUND', 'Пользователь не найден или удалён');
  }

  return {
    user: publicUser(user),
    stats: {
      transactions: user._count.transactions,
      categories: user._count.categories,
      accounts: user._count.accounts,
    },
  };
}
