# Курсовая работа — «Где мои деньги» (Вариант 05)

Веб-приложение для личного финансового учёта: счета, категории, транзакции, бюджеты, отчёты и импорт CSV.

## Стек
- Frontend: HTML + CSS + Vanilla JavaScript (SPA, hash-routing)
- Backend: Node.js + Express
- БД: SQLite + Prisma ORM
- Auth: JWT (Bearer), bcryptjs

## Реализованные функции (ЛР1–ЛР7)
- ЛР1–2: адаптивная вёрстка, семантика, единый UI-стиль.
- ЛР3: интерактив на JS, работа с DOM/событиями, фильтры и динамический рендер.
- ЛР4: клиентская работа с данными, состояния интерфейса (loading/error/empty), уведомления.
- ЛР5: REST API на Express, CRUD транзакций, валидация, обработка ошибок.
- ЛР6: SQLite + Prisma, JWT-авторизация, защита маршрутов, доступ только к своим данным.
- ЛР7: SPA-маршрутизация без перезагрузки, формы создания/редактирования, авторизация в UI, отчёт/дашборд.
- Бонусы: OCR-заглушка чека, план‑факт бюджетов, мультивалютность (BYN/USD/EUR/RUB), OpenAPI/Swagger, автотесты, Docker/Kubernetes и CI.

## Запуск
```bash
npm install
npm run db:push
npm run seed
npm start
```

Приложение: http://localhost:4000  
Консоль API (ЛР06): http://localhost:4000/console  
Swagger UI: http://localhost:4000/api-docs  
OpenAPI: http://localhost:4000/openapi.yaml

## Переменные окружения (.env)
```env
PORT=4000
DATABASE_URL="file:./dev.db"
JWT_SECRET="lab06-local-secret-9f4c1d7a2b6e8f03"
CORS_ORIGIN="*"
```

## Демо-аккаунты (после seed)
- `demo@gde-dengi.local` / `demo12345`
- `second@gde-dengi.local` / `second12345`

## Основные API endpoints
- `POST /api/auth/signup` — регистрация
- `POST /api/auth/login` — вход
- `GET /api/auth/me` — текущий пользователь
- `GET/POST/PATCH/DELETE /api/transactions` — транзакции
- `GET/POST/DELETE /api/accounts` — счета
- `GET/POST/DELETE /api/categories` — категории
- `GET/POST/DELETE /api/budgets` — бюджеты (plan/fact/remaining/percent/overLimit)
- `GET /api/reports/summary` — сводный отчёт (baseCurrency, rates)
- `GET /api-docs` — Swagger UI
- `GET /openapi.yaml` — OpenAPI-спецификация

## Проверки и развёртывание
```bash
npm run lint
npm test
docker compose up --build
kubectl apply -f k8s/
```
CI: `.github/workflows/ci.yml` (npm ci, prisma generate, npm run lint, npm test).

## Примечание
Модель данных включает User, Account, Category, Transaction, Budget. Импорт/экспорт CSV реализован в клиентском интерфейсе (страница «Транзакции»). Поле `currency` добавлено в Account/Transaction; отчёт и бюджеты пересчитываются в базовую валюту BYN по фиксированным курсам из `src/lib/currency.js`.
