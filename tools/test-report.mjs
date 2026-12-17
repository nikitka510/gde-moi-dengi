import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
process.chdir(root);

const testDatabaseUrl = process.env.TEST_DATABASE_URL || 'file:./test.db';
const env = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl,
};

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    env,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    ...options,
  });

  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result;
}

console.log(`$ prisma db push --force-reset (${testDatabaseUrl})`);
run('npx', ['prisma', 'db', 'push', '--force-reset', '--skip-generate']);

console.log('$ node --test tests/api.test.js');
const startedAt = Date.now();
const tests = spawnSync(process.execPath, ['--test', 'tests/api.test.js'], {
  env,
  encoding: 'utf8',
});
const durationMs = Date.now() - startedAt;

const output = [tests.stdout, tests.stderr].filter(Boolean).join('\n').trimEnd();
console.log(output);

const stripAnsi = (value) => value.replace(new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g'), '');
const cleanOutput = stripAnsi(output);

const summary = [
  '$ npm test',
  '',
  '> gde-moi-dengi-lab06@1.0.0 test',
  '> node tools/test-report.mjs',
  '',
  `$ prisma db push --force-reset (${testDatabaseUrl})`,
  'Тестовая база данных пересоздана.',
  '',
  '$ node --test tests/api.test.js',
  cleanOutput,
  '',
  `Код выхода: ${tests.status}`,
  `Длительность: ${(durationMs / 1000).toFixed(2)} с`,
  '',
].join('\n');

mkdirSync('quality', { recursive: true });
writeFileSync('quality/tests.txt', summary, 'utf8');

const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const testsHtml = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>npm test — зелёный прогон (ЛР06)</title>
  <style>
    body { margin: 0; padding: 28px; background: #0b1220; }
    .window {
      max-width: 1180px; margin: 0 auto; border-radius: 14px; overflow: hidden;
      box-shadow: 0 24px 60px rgba(0,0,0,0.45); border: 1px solid #1e293b;
    }
    .bar {
      display: flex; align-items: center; gap: 8px; padding: 12px 16px;
      background: #111c2e; border-bottom: 1px solid #1e293b;
      font-family: Consolas, monospace; color: #94a3b8; font-size: 13px;
    }
    .dot { width: 12px; height: 12px; border-radius: 50%; }
    .dot.red { background: #ef4444; } .dot.yellow { background: #f59e0b; } .dot.green { background: #22c55e; }
    .title { margin-left: 12px; }
    pre {
      margin: 0; padding: 22px; background: #0b1220; color: #dbeafe;
      font-family: Consolas, "Cascadia Mono", monospace; font-size: 13px;
      line-height: 1.55; white-space: pre-wrap; word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="window">
    <div class="bar">
      <span class="dot red"></span><span class="dot yellow"></span><span class="dot green"></span>
      <span class="title">PowerShell — gde-moi-dengi-lab06 — npm test</span>
    </div>
    <pre>${escapeHtml(summary)}</pre>
  </div>
</body>
</html>`;
writeFileSync('quality/tests.html', testsHtml, 'utf8');

console.log(`\nОтчёт о тестах сохранён: quality/tests.txt (${(durationMs / 1000).toFixed(2)} с)`);

process.exit(tests.status ?? 1);
