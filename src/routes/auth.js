import { Router } from 'express';
import { loginHandler, meHandler, signupHandler } from '../controllers/auth.js';
import { auth } from '../middleware/auth.js';

const router = Router();

router.post('/signup', signupHandler);
router.post('/login', loginHandler);
router.get('/me', auth, meHandler);

export default router;
