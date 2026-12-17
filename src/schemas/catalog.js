import { z } from 'zod';

export const currencySchema = z.enum(['BYN', 'USD', 'EUR', 'RUB']);

export const categoryCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Название категории обязательно').max(60, 'Не более 60 символов'),
    icon: z.string().trim().max(40).optional(),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Цвет должен быть в формате #RRGGBB')
      .optional(),
  })
  .strict();

export const accountCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Название счёта обязательно').max(60, 'Не более 60 символов'),
    bank: z.string().trim().max(60).optional(),
    currency: currencySchema.optional().default('BYN'),
  })
  .strict();
