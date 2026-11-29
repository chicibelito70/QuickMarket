import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement, closeShift } from '../controllers/cashController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.get('/status', authenticate, requireRole(['admin', 'supervisor', 'cashier']), getCashStatus);
router.post('/update', authenticate, requireRole(['admin', 'supervisor']), updateCashSettings);
router.post('/move', authenticate, requireRole(['admin', 'supervisor']), addCashMovement);
router.post('/close-shift', authenticate, requireRole(['admin', 'supervisor', 'cashier']), closeShift);

export default router;
