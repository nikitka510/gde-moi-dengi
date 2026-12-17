import { Router } from 'express';
import { listBudgetsHandler, createBudgetHandler, deleteBudgetHandler } from '../controllers/budgets.js';
const router = Router();
router.get('/', listBudgetsHandler);
router.post('/', createBudgetHandler);
router.delete('/:id', deleteBudgetHandler);
export default router;
