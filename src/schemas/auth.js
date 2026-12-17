import { z } from 'zod';

export const signupSchema = z
  .object({
    email: z.string().trim().email('Некорректный email').max(120, 'Email слишком длинный'),
    name: z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(80, 'Имя слишком длинное'),
    password: z.string().min(8, 'Пароль должен содержать минимум 8 символов').max(72, 'Пароль слишком длинный'),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Некорректный email'),
    password: z.string().min(1, 'Пароль обязателен'),
  })
  .strict();

export function formatIssues(error) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    code: issue.code,
    message: issue.message,
  }));
}
