import { Router } from 'express';
import { getPurchases, createPurchase, getProductPriceHistory } from '../controllers/purchasesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Compras: solo admin y supervisor
router.use(authenticate, requireRole(['admin', 'supervisor']));

router.get('/', asyncHandler(getPurchases));
router.post('/', asyncHandler(createPurchase));
router.get('/product/:id/history', asyncHandler(getProductPriceHistory));

export default router;
