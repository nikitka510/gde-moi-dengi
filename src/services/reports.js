import { prisma } from '../lib/prisma.js';
import { convertToBYN, BASE_CURRENCY, FX_RATES_TO_BYN } from '../lib/currency.js';

export async function getSummary(ownerId, query = {}) {
  const where = { ownerId };
  if (query.from || query.to) {
    where.date = {};
    if (query.from) where.date.gte = new Date(query.from);
    if (query.to) where.date.lte = new Date(query.to);
  }

  const transactions = await prisma.transaction.findMany({
    where,
    include: { category: true },
    orderBy: { date: 'desc' },
  });

  let income = 0;
  let expense = 0;

  // group by category+type in base currency
  const grouped = new Map();
  for (const t of transactions) {
    const amountOriginal = Number(t.amount) || 0;
    const amount = convertToBYN(amountOriginal, t.currency || 'BYN');
    if (t.type === 'income') income += amount;
    else expense += amount;

    const name = t.category?.name || 'Без категории';
    const k = `${t.type}__${name}`;
    const cur = grouped.get(k) || { category: name, type: t.type, total: 0, count: 0 };
    cur.total += amount;
    cur.count += 1;
    grouped.set(k, cur);
  }

  const byCategory = [...grouped.values()]
    .map((x) => ({ ...x, total: Number(x.total.toFixed(2)) }))
    .sort((a, b) => b.total - a.total);

  return {
    data: {
      income: Number(income.toFixed(2)),
      expense: Number(expense.toFixed(2)),
      balance: Number((income - expense).toFixed(2)),
      transactionsCount: transactions.length,
      baseCurrency: BASE_CURRENCY,
      rates: FX_RATES_TO_BYN,
      byCategory,
    },
  };
}
