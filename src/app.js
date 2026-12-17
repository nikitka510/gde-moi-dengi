import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { fileURLToPath } from 'node:url';
import authRouter from './routes/auth.js';
import transactionsRouter from './routes/transactions.js';
import { accountsRouter, categoriesRouter } from './routes/catalog.js';
import reportsRouter from './routes/reports.js';
import budgetsRouter from './routes/budgets.js';
import { auth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { config } from './config.js';
import { prisma } from './lib/prisma.js';

const publicDirectory = fileURLToPath(new URL('../public', import.meta.url));

export const app = express();

app.disable('x-powered-by');
app.use(
  cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin,
  }),
);
if (config.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json({ limit: '100kb' }));

// Static frontend (SPA) + demo console
app.use(express.static(publicDirectory));
app.use('/console', express.static(publicDirectory, { index: 'api-console.html' }));
app.get('/api-docs', (req, res) => {
  res.sendFile('api-docs.html', { root: publicDirectory });
});

app.get('/health', async (req, res) => {
  const [users, categories, accounts, transactions] = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.account.count(),
    prisma.transaction.count(),
  ]);

  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: 'connected',
    counts: { users, categories, accounts, transactions },
  });
});

app.use('/api/auth', authRouter);
app.use('/api/accounts', auth, accountsRouter);
app.use('/api/categories', auth, categoriesRouter);
app.use('/api/transactions', auth, transactionsRouter);
app.use('/api/reports', auth, reportsRouter);
app.use('/api/budgets', auth, budgetsRouter);

// SPA fallback (hash routing works without this, but direct links are safer)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile('index.html', { root: publicDirectory });
});

app.use('/api', notFoundHandler);
app.use(errorHandler);
