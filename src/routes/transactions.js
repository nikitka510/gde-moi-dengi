import { Router } from 'express';
import { create, getOne, list, patch, remove, replace } from '../controllers/transactions.js';

const router = Router();

router.get('/', list);
router.get('/:id', getOne);
router.post('/', create);
router.patch('/:id', patch);
router.put('/:id', replace);
router.delete('/:id', remove);

export default router;
