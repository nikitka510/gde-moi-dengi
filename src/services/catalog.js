import { prisma } from '../lib/prisma.js';
import { ApiError } from '../errors/ApiError.js';

export async function listCategories(ownerId) {
  return prisma.category.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function createCategory(ownerId, payload) {
  return prisma.category.create({
    data: {
      ownerId,
      name: payload.name,
      icon: payload.icon ?? null,
      color: payload.color ?? null,
    },
  });
}

export async function deleteCategory(ownerId, id) {
  const category = await prisma.category.findFirst({
    where: { id, ownerId },
    include: { _count: { select: { transactions: true } } },
  });

  if (!category) {
    throw ApiError.notFound('CATEGORY_NOT_FOUND', `Категория "${id}" не найдена`, { id });
  }
  if (category._count.transactions > 0) {
    throw ApiError.conflict(
      'CATEGORY_IN_USE',
      'Нельзя удалить категорию, к которой привязаны транзакции',
      { transactions: category._count.transactions },
    );
  }

  await prisma.category.delete({ where: { id } });
}

export async function listAccounts(ownerId) {
  return prisma.account.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function createAccount(ownerId, payload) {
  return prisma.account.create({
    data: {
      ownerId,
      name: payload.name,
      bank: payload.bank ?? null,
      currency: payload.currency || 'BYN',
    },
  });
}

export async function deleteAccount(ownerId, id) {
  const account = await prisma.account.findFirst({
    where: { id, ownerId },
    include: { _count: { select: { transactions: true } } },
  });

  if (!account) {
    throw ApiError.notFound('ACCOUNT_NOT_FOUND', `Счёт "${id}" не найден`, { id });
  }
  if (account._count.transactions > 0) {
    throw ApiError.conflict(
      'ACCOUNT_IN_USE',
      'Нельзя удалить счёт, к которому привязаны транзакции',
      { transactions: account._count.transactions },
    );
  }

  await prisma.account.delete({ where: { id } });
}
