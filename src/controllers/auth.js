import { loginSchema, signupSchema } from '../schemas/auth.js';
import { parse } from '../middleware/validate.js';
import { getUserProfile, login, signup } from '../services/auth.js';

export async function signupHandler(req, res, next) {
  try {
    const payload = parse(signupSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные для регистрации',
    });
    const result = await signup(payload);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(req, res, next) {
  try {
    const payload = parse(loginSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные для входа',
    });
    const result = await login(payload);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function meHandler(req, res, next) {
  try {
    const result = await getUserProfile(req.user.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
