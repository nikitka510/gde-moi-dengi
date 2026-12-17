import { accountCreateSchema, categoryCreateSchema } from '../schemas/catalog.js';
import { parse } from '../middleware/validate.js';
import {
  createAccount,
  createCategory,
  deleteAccount,
  deleteCategory,
  listAccounts,
  listCategories,
} from '../services/catalog.js';

export async function listCategoriesHandler(req, res, next) {
  try {
    const data = await listCategories(req.user.id);
    res.status(200).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function createCategoryHandler(req, res, next) {
  try {
    const payload = parse(categoryCreateSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные категории',
    });
    const data = await createCategory(req.user.id, payload);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function deleteCategoryHandler(req, res, next) {
  try {
    await deleteCategory(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function listAccountsHandler(req, res, next) {
  try {
    const data = await listAccounts(req.user.id);
    res.status(200).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function createAccountHandler(req, res, next) {
  try {
    const payload = parse(accountCreateSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные счёта',
    });
    const data = await createAccount(req.user.id, payload);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
}

export async function deleteAccountHandler(req, res, next) {
  try {
    await deleteAccount(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
