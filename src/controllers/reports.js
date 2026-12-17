import { getSummary } from '../services/reports.js';

export async function summaryHandler(req, res, next) {
  try {
    const result = await getSummary(req.user.id, req.query);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
