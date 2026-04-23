import { Router } from 'express';
import { getPurchases, createPurchase, getProductPriceHistory } from '../controllers/purchasesController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.get('/', authenticate, getPurchases);
router.post('/', authenticate, createPurchase);
router.get('/product/:id/history', authenticate, getProductPriceHistory);

export default router;
