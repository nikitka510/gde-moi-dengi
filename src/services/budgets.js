import { prisma } from '../lib/prisma.js';
import { ApiError } from '../errors/ApiError.js';
import { convertToBYN, BASE_CURRENCY } from '../lib/currency.js';

function parseId(id) {
  if (!id || typeof id !== 'string') throw ApiError.badRequest('INVALID_ID', 'Некорректный id');
  return id;
}

function monthRange(year, month) {
  const from = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const to = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { from, to };
}

async function computeSpent(ownerId, budget) {
  const { from, to } = monthRange(budget.year, budget.month);
  const where = {
    ownerId,
    type: 'expense',
    date: { gte: from, lte: to },
  };
  if (budget.categoryId) where.categoryId = budget.categoryId;
  const txs = await prisma.transaction.findMany({ where, select: { amount: true, currency: true } });
  const spent = txs.reduce((sum, t) => sum + convertToBYN(t.amount, t.currency || 'BYN'), 0);
  return Number(spent.toFixed(2));
}

function withPlanFact(budget, spent) {
  const limit = Number(budget.limit) || 0;
  const remaining = Number((limit - spent).toFixed(2));
  const percent = limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : 0;
  return {
    ...budget,
    currency: BASE_CURRENCY,
    plan: limit,
    fact: spent,
    remaining,
    percent,
    overLimit: spent > limit,
  };
}

export async function listBudgets(ownerId, query = {}) {
  const where = { ownerId };
  if (query.year) where.year = Number(query.year);
  if (query.month) where.month = Number(query.month);
  const items = await prisma.budget.findMany({
    where,
    include: { category: true },
    orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
  });
  const data = [];
  for (const item of items) {
    const spent = await computeSpent(ownerId, item);
    data.push(withPlanFact(item, spent));
  }
  return { data, meta: { baseCurrency: BASE_CURRENCY } };
}

export async function createBudget(ownerId, payload) {
  const name = String(payload.name || '').trim();
  const limit = Number(payload.limit);
  const month = Number(payload.month);
  const year = Number(payload.year);
  const period = 'month';
  const categoryId = payload.categoryId || null;
  if (!name) throw ApiError.badRequest('VALIDATION_ERROR', 'Название бюджета обязательно');
  if (!Number.isFinite(limit) || limit <= 0) throw ApiError.badRequest('VALIDATION_ERROR', 'Лимит должен быть больше 0');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw ApiError.badRequest('VALIDATION_ERROR', 'Месяц должен быть от 1 до 12');
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw ApiError.badRequest('VALIDATION_ERROR', 'Некорректный год');
  if (categoryId) {
    const cat = await prisma.category.findFirst({ where: { id: categoryId, ownerId } });
    if (!cat) throw ApiError.badRequest('VALIDATION_ERROR', 'Категория не найдена');
  }
  const item = await prisma.budget.create({
    data: { name, limit, period, month, year, ownerId, categoryId },
    include: { category: true },
  });
  const spent = await computeSpent(ownerId, item);
  return { data: withPlanFact(item, spent) };
}

export async function deleteBudget(ownerId, id) {
  const budgetId = parseId(id);
  const existing = await prisma.budget.findFirst({ where: { id: budgetId, ownerId } });
  if (!existing) throw ApiError.notFound('BUDGET_NOT_FOUND', 'Бюджет не найден');
  await prisma.budget.delete({ where: { id: budgetId } });
}
