import {
  transactionCreateSchema,
  transactionListQuerySchema,
  transactionUpdateSchema,
} from '../schemas/transaction.js';
import { parse } from '../middleware/validate.js';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  replaceTransaction,
  updateTransaction,
} from '../services/transactions.js';

export async function list(req, res, next) {
  try {
    const query = parse(transactionListQuerySchema, req.query, {
      status: 400,
      code: 'INVALID_QUERY',
      message: 'Некорректные параметры запроса',
    });
    const result = await listTransactions(req.user.id, query);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getOne(req, res, next) {
  try {
    const result = await getTransaction(req.user.id, req.params.id);
    res.status(200).json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const payload = parse(transactionCreateSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные транзакции',
    });
    const result = await createTransaction(req.user.id, payload);
    res.status(201).json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function patch(req, res, next) {
  try {
    const payload = parse(transactionUpdateSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные для частичного обновления',
    });
    const result = await updateTransaction(req.user.id, req.params.id, payload);
    res.status(200).json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function replace(req, res, next) {
  try {
    const payload = parse(transactionCreateSchema, req.body, {
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Некорректные данные для замены транзакции',
    });
    const result = await replaceTransaction(req.user.id, req.params.id, payload);
    res.status(200).json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    await deleteTransaction(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
