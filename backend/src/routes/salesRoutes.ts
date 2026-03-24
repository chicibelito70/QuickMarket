import { Router } from 'express';
import { createSale } from '../controllers/salesController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

// All sales routes require authentication
router.use(authenticate);

router.post('/', createSale);

export default router;
