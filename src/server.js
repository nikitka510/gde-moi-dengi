import { app } from './app.js';
import { config } from './config.js';
import { prisma } from './lib/prisma.js';

const server = app.listen(config.port, () => {
  console.log(`API ЛР06 запущен: http://localhost:${config.port}`);
  console.log(`Консоль запросов: http://localhost:${config.port}/console`);
});

async function shutdown(signal) {
  console.log(`\n${signal}: останавливаю сервер...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
