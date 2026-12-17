import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_USERS = [
  {
    email: 'demo@gde-dengi.local',
    name: 'Демо Пользователь',
    password: 'demo12345',
    categories: [
      ['salary', 'Зарплата', 'briefcase', '#0e9f6e'],
      ['freelance', 'Фриланс', 'laptop', '#0284c7'],
      ['groceries', 'Продукты', 'cart', '#d97706'],
      ['cafe', 'Кафе и рестораны', 'cup', '#ea580c'],
      ['transport', 'Транспорт', 'bus', '#6366f1'],
      ['housing', 'Жильё', 'home', '#8b5cf6'],
      ['subscriptions', 'Подписки', 'tv', '#db2777'],
      ['health', 'Здоровье', 'heart', '#e11d48'],
      ['fun', 'Развлечения', 'film', '#0d9488'],
      ['education', 'Образование', 'book', '#2563eb'],
      ['transfer', 'Переводы', 'transfer', '#64748b'],
    ],
    accounts: [
      ['acc-main', 'Основная карта', 'Приорбанк', 'BYN'],
      ['acc-cash', 'Наличные', '—', 'BYN'],
      ['acc-save', 'Накопительный счёт', 'БПС-Сбербанк', 'USD'],
    ],
    transactions: [
      ['Зарплата за октябрь', 'Октябрьская выплата на карту', 2450, 'income', 'salary', 'acc-main', '2026-10-28T09:00:00+03:00', 'BYN'],
      ['Аренда квартиры', 'Ноябрь, оплата заранее', 650, 'expense', 'housing', 'acc-main', '2026-10-28T10:30:00+03:00', 'BYN'],
      ['Продукты в Green', 'Еженедельная закупка', 84.35, 'expense', 'groceries', 'acc-main', '2026-10-27T18:12:00+03:00', 'BYN'],
      ['Кофе с коллегами', 'Утренний ритуал', 12.5, 'expense', 'cafe', 'acc-cash', '2026-10-27T08:45:00+03:00', 'BYN'],
      ['Проездной на месяц', 'Городской транспорт', 52, 'expense', 'transport', 'acc-main', '2026-10-26T07:30:00+03:00', 'BYN'],
      ['Фриланс: лендинг', 'Оплата по счёту № 47', 420, 'income', 'freelance', 'acc-main', '2026-10-25T16:00:00+03:00', 'USD'],
      ['Подписка на музыку', 'Семейный тариф', 9.99, 'expense', 'subscriptions', 'acc-main', '2026-10-25T12:00:00+03:00', 'USD'],
      ['Ужин в «Тбилисо»', 'Встреча с друзьями', 46.8, 'expense', 'cafe', 'acc-main', '2026-10-24T20:10:00+03:00', 'BYN'],
      ['Аптека', 'Витамины и пластыри', 27.4, 'expense', 'health', 'acc-cash', '2026-10-24T11:20:00+03:00', 'BYN'],
      ['Кино «Дюна 3»', 'Вечерний сеанс, 2 билета', 18, 'expense', 'fun', 'acc-main', '2026-10-23T19:40:00+03:00', 'BYN'],
      ['Курс по JavaScript', 'Модуль 3: асинхронность', 120, 'expense', 'education', 'acc-main', '2026-10-22T10:00:00+03:00', 'EUR'],
      ['Продукты в «Санта»', 'Акция на овощи', 63.2, 'expense', 'groceries', 'acc-main', '2026-10-21T17:55:00+03:00', 'BYN'],
      ['Перевод от бабушки', 'На новый ноутбук', 150, 'income', 'transfer', 'acc-save', '2026-10-21T12:15:00+03:00', 'USD'],
      ['Заправка', 'Полный бак, 95-й', 95, 'expense', 'transport', 'acc-main', '2026-10-20T08:05:00+03:00', 'BYN'],
      ['Продукты на неделю', 'Супермаркет у дома', 71.1, 'expense', 'groceries', 'acc-main', '2026-10-19T19:20:00+03:00', 'BYN'],
      ['Онлайн-кинотеатр', 'Подписка, месячный платёж', 7.5, 'expense', 'subscriptions', 'acc-main', '2026-10-18T09:30:00+03:00', 'USD'],
      ['Кофейня «Кава»', 'Капучино и круассан', 8.9, 'expense', 'cafe', 'acc-cash', '2026-10-17T10:40:00+03:00', 'BYN'],
      ['Спортзал', 'Абонемент на 8 занятий', 60, 'expense', 'health', 'acc-main', '2026-10-16T18:00:00+03:00', 'BYN'],
      ['Концерт в «ЦЕХе»', 'Билет на пятницу', 75, 'expense', 'fun', 'acc-main', '2026-10-15T21:30:00+03:00', 'BYN'],
      ['Книги', 'Две книги по фронтенду', 39.9, 'expense', 'education', 'acc-main', '2026-10-14T14:10:00+03:00', 'BYN'],
      ['Фриланс: правки', 'Доработки после сдачи', 180, 'income', 'freelance', 'acc-main', '2026-10-13T17:45:00+03:00', 'USD'],
      ['Коммунальные услуги', 'Свет, вода, интернет', 92.3, 'expense', 'housing', 'acc-main', '2026-10-12T11:00:00+03:00', 'BYN'],
      ['Такси до вокзала', 'Поездка к родителям', 14, 'expense', 'transport', 'acc-cash', '2026-10-11T06:50:00+03:00', 'BYN'],
      ['Продукты', 'Быстрый заход в магазин', 58.75, 'expense', 'groceries', 'acc-main', '2026-10-10T20:05:00+03:00', 'BYN'],
    ],
    budgets: [
      { name: 'Продукты (октябрь)', limit: 300, month: 10, year: 2026, categoryKey: 'groceries' },
      { name: 'Кафе и развлечения (октябрь)', limit: 150, month: 10, year: 2026, categoryKey: 'cafe' },
      { name: 'Общий бюджет на месяц', limit: 1500, month: 10, year: 2026, categoryKey: null },
    ],
  },
  {
    email: 'second@gde-dengi.local',
    name: 'Второй Пользователь',
    password: 'second12345',
    categories: [
      ['salary', 'Зарплата', 'briefcase', '#0e9f6e'],
      ['groceries', 'Продукты', 'cart', '#d97706'],
      ['transport', 'Транспорт', 'bus', '#6366f1'],
      ['fun', 'Развлечения', 'film', '#0d9488'],
    ],
    accounts: [
      ['acc-main', 'Карта второго пользователя', 'Беларусбанк', 'BYN'],
      ['acc-cash', 'Кошелёк', '—', 'BYN'],
    ],
    transactions: [
      ['Зарплата (второй пользователь)', 'Демонстрация изоляции данных', 1800, 'income', 'salary', 'acc-main', '2026-10-28T09:00:00+03:00', 'BYN'],
      ['Продукты (второй пользователь)', 'Отдельный список транзакций', 45.6, 'expense', 'groceries', 'acc-main', '2026-10-27T19:00:00+03:00', 'BYN'],
      ['Метро', 'Проезд', 0.9, 'expense', 'transport', 'acc-cash', '2026-10-27T08:00:00+03:00', 'BYN'],
      ['Кино (второй пользователь)', 'Один билет', 9, 'expense', 'fun', 'acc-main', '2026-10-26T20:00:00+03:00', 'EUR'],
    ],
  },
];

async function resetDemoUsers(emails) {
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { id: true },
  });
  const ids = users.map((user) => user.id);

  if (ids.length === 0) {
    return;
  }

  await prisma.budget.deleteMany({ where: { ownerId: { in: ids } } });
  await prisma.transaction.deleteMany({ where: { ownerId: { in: ids } } });
  await prisma.category.deleteMany({ where: { ownerId: { in: ids } } });
  await prisma.account.deleteMany({ where: { ownerId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

async function createDemoUser(spec) {
  const passwordHash = await bcrypt.hash(spec.password, 10);
  const user = await prisma.user.create({
    data: {
      email: spec.email,
      name: spec.name,
      passwordHash,
    },
  });

  const categoryIds = new Map();
  for (const [key, name, icon, color] of spec.categories) {
    const category = await prisma.category.create({
      data: { ownerId: user.id, name, icon, color },
    });
    categoryIds.set(key, category.id);
  }

  const accountIds = new Map();
  for (const [key, name, bank, currency] of spec.accounts) {
    const account = await prisma.account.create({
      data: { ownerId: user.id, name, bank, currency: currency || 'BYN' },
    });
    accountIds.set(key, account.id);
  }

  for (const [title, note, amount, type, categoryKey, accountKey, date, currency] of spec.transactions) {
    await prisma.transaction.create({
      data: {
        ownerId: user.id,
        title,
        note,
        type,
        amount,
        currency: currency || 'BYN',
        date: new Date(date),
        categoryId: categoryIds.get(categoryKey),
        accountId: accountIds.get(accountKey),
      },
    });
  }

  const budgets = spec.budgets || [];
  for (const b of budgets) {
    await prisma.budget.create({
      data: {
        ownerId: user.id,
        name: b.name,
        limit: b.limit,
        period: 'month',
        month: b.month,
        year: b.year,
        categoryId: b.categoryKey ? categoryIds.get(b.categoryKey) : null,
      },
    });
  }

  return {
    user,
    categories: categoryIds.size,
    accounts: accountIds.size,
    transactions: spec.transactions.length,
    budgets: budgets.length,
  };
}

async function main() {
  const emails = DEMO_USERS.map((user) => user.email);
  await resetDemoUsers(emails);

  for (const spec of DEMO_USERS) {
    const result = await createDemoUser(spec);
    console.log(
      `seed: ${result.user.email} — категорий ${result.categories}, счетов ${result.accounts}, транзакций ${result.transactions}, бюджетов ${result.budgets || 0}`,
    );
  }

  console.log('seed: готово. Пароли демо-пользователей: demo12345 и second12345');
}

main()
  .catch((error) => {
    console.error('seed: ошибка', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
