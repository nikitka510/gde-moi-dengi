import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { prisma } from '../src/lib/prisma.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputDirectory = `${root}/quality`;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatDate(date) {
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}

const users = await prisma.user.findMany({
  orderBy: { createdAt: 'asc' },
  include: {
    _count: { select: { transactions: true, categories: true, accounts: true } },
  },
});

const rows = users
  .map(
    (user) => `
      <tr>
        <td class="mono">${escapeHtml(user.id)}</td>
        <td>${escapeHtml(user.email)}</td>
        <td>${escapeHtml(user.name)}</td>
        <td class="mono hash">${escapeHtml(user.passwordHash)}</td>
        <td class="num">${user._count.transactions}</td>
        <td class="num">${user._count.categories}</td>
        <td class="num">${user._count.accounts}</td>
        <td class="nowrap">${escapeHtml(formatDate(user.createdAt))}</td>
      </tr>`,
  )
  .join('\n');

const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Таблица User — хеши паролей (ЛР06)</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      font-family: "Segoe UI", Roboto, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
    }
    h1 { margin: 0 0 8px; font-size: 26px; }
    p.sub { margin: 0 0 24px; color: #475569; }
    .card {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
      overflow: hidden;
    }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    thead th {
      text-align: left;
      padding: 14px 16px;
      background: #0f172a;
      color: #e2e8f0;
      font-size: 12px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    tbody td { padding: 14px 16px; border-top: 1px solid #e2e8f0; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .mono { font-family: Consolas, "Cascadia Mono", monospace; font-size: 12px; }
    .hash { color: #b91c1c; max-width: 360px; word-break: break-all; }
    .num { text-align: center; font-weight: 600; }
    .nowrap { white-space: nowrap; }
    .note {
      margin-top: 18px;
      padding: 14px 18px;
      border-left: 4px solid #0e9f6e;
      background: #ecfdf5;
      color: #065f46;
      border-radius: 8px;
      font-size: 14px;
    }
    .meta { margin-top: 14px; color: #64748b; font-size: 13px; }
  </style>
</head>
<body>
  <h1>SQLite · таблица User</h1>
  <p class="sub">Поле <b>passwordHash</b> содержит bcrypt-хеш: открытые пароли в базе не хранятся.</p>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>id</th>
          <th>email</th>
          <th>name</th>
          <th>passwordHash</th>
          <th>txn</th>
          <th>cat</th>
          <th>acc</th>
          <th>createdAt</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>
  <div class="note">Хеши начинаются с <span class="mono">$2a$10$</span> — это bcrypt с 10 раундами соли.</div>
  <div class="meta">Снимок сформирован: ${escapeHtml(new Date().toLocaleString('ru-RU'))} · пользователей: ${users.length}</div>
</body>
</html>`;

mkdirSync(outputDirectory, { recursive: true });
writeFileSync(`${outputDirectory}/users-snapshot.html`, html, 'utf8');

console.log('Таблица User:');
console.table(
  users.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    passwordHash: `${user.passwordHash.slice(0, 29)}…`,
    transactions: user._count.transactions,
  })),
);
console.log('\nСнимок сохранён: quality/users-snapshot.html');

await prisma.$disconnect();
