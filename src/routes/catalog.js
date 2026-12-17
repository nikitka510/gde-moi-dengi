import { Router } from 'express';
import {
  createAccountHandler,
  createCategoryHandler,
  deleteAccountHandler,
  deleteCategoryHandler,
  listAccountsHandler,
  listCategoriesHandler,
} from '../controllers/catalog.js';

export const categoriesRouter = Router();
categoriesRouter.get('/', listCategoriesHandler);
categoriesRouter.post('/', createCategoryHandler);
categoriesRouter.delete('/:id', deleteCategoryHandler);

export const accountsRouter = Router();
accountsRouter.get('/', listAccountsHandler);
accountsRouter.post('/', createAccountHandler);
accountsRouter.delete('/:id', deleteAccountHandler);
