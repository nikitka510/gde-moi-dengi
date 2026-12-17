import { z } from 'zod';
import { formatIssues } from './auth.js';

export { formatIssues };

export const transactionTypeSchema = z.enum(['income', 'expense']);
export const currencySchema = z.enum(['BYN', 'USD', 'EUR', 'RUB']);

export const transactionCreateSchema = z
  .object({
    title: z.string().trim().min(1, 'Название обязательно').max(100, 'Не более 100 символов'),
    note: z.string().trim().max(300, 'Не более 300 символов').optional(),
    type: transactionTypeSchema,
    amount: z
      .number({ invalid_type_error: 'Сумма должна быть числом' })
      .positive('Сумма должна быть больше нуля')
      .max(1_000_000_000, 'Сумма не может превышать 1 000 000 000'),
    currency: currencySchema.optional().default('BYN'),
    date: z.string().datetime({ offset: true, message: 'Дата должна быть в формате ISO 8601' }),
    categoryId: z.string().trim().min(1, 'Категория обязательна'),
    accountId: z.string().trim().min(1, 'Счёт обязателен'),
  })
  .strict();

export const transactionUpdateSchema = transactionCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Нужно передать хотя бы одно поле',
  });

export const transactionListQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Поисковый запрос не более 100 символов').optional(),
    type: transactionTypeSchema.optional(),
    categoryId: z.string().trim().min(1).optional(),
    accountId: z.string().trim().min(1).optional(),
    from: z.string().datetime({ offset: true, message: 'from должен быть в формате ISO 8601' }).optional(),
    to: z.string().datetime({ offset: true, message: 'to должен быть в формате ISO 8601' }).optional(),
    sort: z.enum(['date', 'amount', 'title']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  })
  .strict();
