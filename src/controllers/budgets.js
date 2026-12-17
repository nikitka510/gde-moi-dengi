import { listBudgets, createBudget, deleteBudget } from '../services/budgets.js';

export async function listBudgetsHandler(req,res,next){ try { res.json(await listBudgets(req.user.id, req.query)); } catch(e){ next(e); } }
export async function createBudgetHandler(req,res,next){ try { res.status(201).json(await createBudget(req.user.id, req.body||{})); } catch(e){ next(e); } }
export async function deleteBudgetHandler(req,res,next){ try { await deleteBudget(req.user.id, req.params.id); res.status(204).send(); } catch(e){ next(e); } }
