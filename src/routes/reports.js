import { Router } from 'express';
import { summaryHandler } from '../controllers/reports.js';

const router = Router();

router.get('/summary', summaryHandler);

export default router;
