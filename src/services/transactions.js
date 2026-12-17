import { prisma } from '../lib/prisma.js';
import { ApiError } from '../errors/ApiError.js';

function serializeTransaction(transaction) {
  return {
    id: transaction.id,
    title: transaction.title,
    note: transaction.note ?? '',
    type: transaction.type,
    amount: transaction.amount,
    currency: transaction.currency || 'BYN',
    date: transaction.date.toISOString(),
    categoryId: transaction.categoryId,
    accountId: transaction.accountId,
    category: transaction.category
      ? {
          id: transaction.category.id,
          name: transaction.category.name,
          icon: transaction.category.icon,
          color: transaction.category.color,
        }
      : undefined,
    account: transaction.account
      ? {
          id: transaction.account.id,
          name: transaction.account.name,
          bank: transaction.account.bank,
          currency: transaction.account.currency || 'BYN',
        }
      : undefined,
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString(),
  };
}

async function ensureReferences(ownerId, payload) {
  if (payload.categoryId !== undefined) {
    const category = await prisma.category.findFirst({
      where: { id: payload.categoryId, ownerId },
      select: { id: true },
    });
    if (!category) {
      throw ApiError.unprocessable(
        'UNKNOWN_CATEGORY',
        `Категория "${payload.categoryId}" не найдена у текущего пользователя`,
        { field: 'categoryId', value: payload.categoryId },
      );
    }
  }

  if (payload.accountId !== undefined) {
    const account = await prisma.account.findFirst({
      where: { id: payload.accountId, ownerId },
      select: { id: true },
    });
    if (!account) {
      throw ApiError.unprocessable(
        'UNKNOWN_ACCOUNT',
        `Счёт "${payload.accountId}" не найден у текущего пользователя`,
        { field: 'accountId', value: payload.accountId },
      );
    }
  }
}

async function findOwnedOrThrow(ownerId, id) {
  const transaction = await prisma.transaction.findFirst({
    where: { id, ownerId },
    include: { category: true, account: true },
  });

  if (!transaction) {
    // 404, а не 403: не подтверждаем существование чужой записи.
    throw ApiError.notFound('TRANSACTION_NOT_FOUND', `Транзакция "${id}" не найдена`, { id });
  }

  return transaction;
}

function buildWhere(ownerId, query) {
  const where = { ownerId };
  const search = (query.q || '').trim();

  if (query.type) {
    where.type = query.type;
  }
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }
  if (query.accountId) {
    where.accountId = query.accountId;
  }
  if (query.from || query.to) {
    where.date = {};
    if (query.from) {
      where.date.gte = new Date(query.from);
    }
    if (query.to) {
      where.date.lte = new Date(query.to);
    }
  }
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { note: { contains: search } },
    ];
  }

  return where;
}

export async function listTransactions(ownerId, query = {}) {
  const limit = query.limit ?? 10;
  const offset = query.offset ?? 0;
  const sort = query.sort ?? 'date';
  const order = query.order ?? 'desc';
  const where = buildWhere(ownerId, query);

  const [total, rows] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: { category: true, account: true },
      orderBy: { [sort]: order },
      skip: offset,
      take: limit,
    }),
  ]);

  return {
    data: rows.map(serializeTransaction),
    meta: {
      total,
      limit,
      offset,
      returned: rows.length,
    },
  };
}

export async function getTransaction(ownerId, id) {
  const transaction = await findOwnedOrThrow(ownerId, id);
  return serializeTransaction(transaction);
}

export async function createTransaction(ownerId, payload) {
  await ensureReferences(ownerId, payload);

  const transaction = await prisma.transaction.create({
    data: {
      ownerId,
      title: payload.title,
      note: payload.note ?? null,
      type: payload.type,
      amount: payload.amount,
      currency: payload.currency || 'BYN',
      date: new Date(payload.date),
      categoryId: payload.categoryId,
      accountId: payload.accountId,
    },
    include: { category: true, account: true },
  });

  return serializeTransaction(transaction);
}

export async function updateTransaction(ownerId, id, payload) {
  await findOwnedOrThrow(ownerId, id);
  await ensureReferences(ownerId, payload);

  const data = { ...payload };
  if (data.date !== undefined) {
    data.date = new Date(data.date);
  }
  if (data.note !== undefined && data.note === '') {
    data.note = null;
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data,
    include: { category: true, account: true },
  });

  return serializeTransaction(transaction);
}

export async function replaceTransaction(ownerId, id, payload) {
  await findOwnedOrThrow(ownerId, id);
  await ensureReferences(ownerId, payload);

  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      title: payload.title,
      note: payload.note ?? null,
      type: payload.type,
      amount: payload.amount,
      currency: payload.currency || 'BYN',
      date: new Date(payload.date),
      categoryId: payload.categoryId,
      accountId: payload.accountId,
    },
    include: { category: true, account: true },
  });

  return serializeTransaction(transaction);
}

export async function deleteTransaction(ownerId, id) {
  await findOwnedOrThrow(ownerId, id);
  await prisma.transaction.delete({ where: { id } });
}
