import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement } from '../controllers/cashController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

router.get('/status', authenticate, getCashStatus);
router.post('/update', authenticate, updateCashSettings);
router.post('/move', authenticate, addCashMovement);

export default router;
