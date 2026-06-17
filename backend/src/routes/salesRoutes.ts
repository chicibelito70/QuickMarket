import { Router } from 'express';
import { createSale } from '../controllers/salesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// All sales routes require authentication and proper role
router.use(authenticate, requireRole(['admin', 'supervisor', 'cashier', 'master']));

router.post('/', createSale);

export default router;
