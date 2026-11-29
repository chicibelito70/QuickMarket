import { Router } from 'express';
import { getPurchases, createPurchase, getProductPriceHistory } from '../controllers/purchasesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// Secure all routes for admin and supervisor
router.use(authenticate, requireRole(['admin', 'supervisor']));

router.get('/', getPurchases);
router.post('/', createPurchase);
router.get('/product/:id/history', getProductPriceHistory);

export default router;
