import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

if (process.env.NODE_ENV !== 'test') {
  throw new Error('Тесты запускаются только через `npm test` (NODE_ENV=test, отдельная БД).');
}

const stamp = Date.now();
const userA = {
  email: `alice.${stamp}@lab06.local`,
  name: 'Алиса Тестова',
  password: 'alice-pass-123',
};
const userB = {
  email: `boris.${stamp}@lab06.local`,
  name: 'Борис Тестов',
  password: 'boris-pass-123',
};

const state = {
  tokenA: null,
  tokenB: null,
  categoryA: null,
  accountA: null,
  categoryB: null,
  accountB: null,
  transactionA: null,
};

async function signup(user, role) {
  const response = await request(app).post('/api/auth/signup').send(user).expect(201);
  state[`token${role}`] = response.body.token;
  return response.body;
}

async function createCatalog(token, role) {
  const category = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: `Категория ${role}`, icon: 'cart', color: '#0e9f6e' })
    .expect(201);
  const account = await request(app)
    .post('/api/accounts')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: `Счёт ${role}`, bank: 'Тест-банк' })
    .expect(201);
  state[`category${role}`] = category.body.data;
  state[`account${role}`] = account.body.data;
}

function transactionPayload(role) {
  return {
    title: `Транзакция ${role}`,
    note: 'Создана автотестом',
    type: 'expense',
    amount: 42.5,
    date: '2026-11-01T10:00:00+03:00',
    categoryId: state[`category${role}`].id,
    accountId: state[`account${role}`].id,
  };
}

before(async () => {
  await signup(userA, 'A');
  await signup(userB, 'B');
  await createCatalog(state.tokenA, 'A');
  await createCatalog(state.tokenB, 'B');
});

after(async () => {
  await prisma.$disconnect();
});

describe('Аутентификация и защита маршрутов', () => {
  it('без токена защищённый маршрут отвечает 401', async () => {
    const response = await request(app).get('/api/transactions').expect(401);
    assert.equal(response.body.error.code, 'AUTH_REQUIRED');
  });

  it('некорректный токен отклоняется с 401', async () => {
    const response = await request(app)
      .get('/api/transactions')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
    assert.equal(response.body.error.code, 'INVALID_TOKEN');
  });

  it('регистрация и вход выдают JWT, /me возвращает профиль', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: userA.email, password: userA.password })
      .expect(200);

    assert.ok(login.body.token, 'в ответе должен быть токен');
    assert.equal(login.body.user.email, userA.email);
    assert.equal(login.body.user.passwordHash, undefined, 'хеш пароля не должен попадать в ответ');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(200);

    assert.equal(me.body.user.email, userA.email);
    assert.equal(me.body.stats.categories, 1);
    assert.equal(me.body.stats.accounts, 1);
  });

  it('пароли в БД хранятся только в виде bcrypt-хеша', async () => {
    const stored = await prisma.user.findUnique({ where: { email: userA.email } });
    assert.ok(stored, 'пользователь должен существовать');
    assert.notEqual(stored.passwordHash, userA.password);
    assert.match(stored.passwordHash, /^\$2[aby]\$/);
  });

  it('повторная регистрация с тем же email возвращает 409', async () => {
    const response = await request(app)
      .post('/api/auth/signup')
      .send(userA)
      .expect(409);
    assert.equal(response.body.error.code, 'EMAIL_TAKEN');
  });
});

describe('CRUD и изоляция данных по владельцу', () => {
  it('пользователь A создаёт и читает свою транзакцию', async () => {
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .send(transactionPayload('A'))
      .expect(201);

    state.transactionA = created.body.data;
    assert.equal(created.body.data.type, 'expense');
    assert.equal(created.body.data.amount, 42.5);
    assert.equal(created.body.data.category.id, state.categoryA.id);

    const list = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .expect(200);

    assert.equal(list.body.meta.total, 1);
    assert.equal(list.body.data[0].id, state.transactionA.id);
  });

  it('пользователь B не видит список транзакций пользователя A', async () => {
    const list = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenB}`)
      .expect(200);

    assert.equal(list.body.meta.total, 0);
    assert.deepEqual(list.body.data, []);
  });

  it('пользователь B не может прочитать, изменить или удалить чужую транзакцию', async () => {
    await request(app)
      .get(`/api/transactions/${state.transactionA.id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .expect(404);

    await request(app)
      .patch(`/api/transactions/${state.transactionA.id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .send({ amount: 1 })
      .expect(404);

    await request(app)
      .delete(`/api/transactions/${state.transactionA.id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .expect(404);
  });

  it('нельзя привязать транзакцию к чужой категории', async () => {
    const response = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenB}`)
      .send({
        ...transactionPayload('B'),
        categoryId: state.categoryA.id,
      })
      .expect(422);

    assert.equal(response.body.error.code, 'UNKNOWN_CATEGORY');
  });

  it('пользователь B может выполнить полный CRUD над своими данными', async () => {
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenB}`)
      .send(transactionPayload('B'))
      .expect(201);

    const id = created.body.data.id;
    assert.equal(created.body.data.title, 'Транзакция B');

    const patched = await request(app)
      .patch(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .send({ amount: 99.9 })
      .expect(200);
    assert.equal(patched.body.data.amount, 99.9);

    const replaced = await request(app)
      .put(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .send({ ...transactionPayload('B'), title: 'Обновлённая транзакция B', type: 'income' })
      .expect(200);
    assert.equal(replaced.body.data.type, 'income');

    await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .expect(204);

    const afterDelete = await request(app)
      .get(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${state.tokenB}`)
      .expect(404);
    assert.equal(afterDelete.body.error.code, 'TRANSACTION_NOT_FOUND');
  });
});

describe('Бюджеты, отчёты и мультивалюта', () => {
  it('создаёт транзакцию с валютой USD и возвращает currency', async () => {
    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .send({ ...transactionPayload('A'), title: 'USD income', type: 'income', amount: 100, currency: 'USD' })
      .expect(201);
    assert.equal(created.body.data.currency, 'USD');
    // cleanup: delete it to not affect other assumptions too much
    await request(app)
      .delete(`/api/transactions/${created.body.data.id}`)
      .set('Authorization', `Bearer ${state.tokenA}`)
      .expect(204);
  });

  it('отчёт summary возвращает базовую валюту и агрегаты', async () => {
    const res = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .expect(200);
    assert.equal(res.body.data.baseCurrency, 'BYN');
    assert.equal(typeof res.body.data.income, 'number');
    assert.equal(typeof res.body.data.expense, 'number');
    assert.equal(typeof res.body.data.balance, 'number');
    assert.ok(Array.isArray(res.body.data.byCategory));
  });

  it('создаёт бюджет и возвращает план-факт поля', async () => {
    const created = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .send({ name: 'Тестовый бюджет', limit: 500, month: 11, year: 2026, period: 'month', categoryId: state.categoryA.id })
      .expect(201);
    assert.equal(created.body.data.plan, 500);
    assert.equal(typeof created.body.data.fact, 'number');
    assert.equal(typeof created.body.data.remaining, 'number');

    const list = await request(app)
      .get('/api/budgets?month=11&year=2026')
      .set('Authorization', `Bearer ${state.tokenA}`)
      .expect(200);
    assert.ok(list.body.data.some((b) => b.id === created.body.data.id));

    await request(app)
      .delete(`/api/budgets/${created.body.data.id}`)
      .set('Authorization', `Bearer ${state.tokenA}`)
      .expect(204);
  });
});
