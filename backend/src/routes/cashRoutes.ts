import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement, closeShift } from '../controllers/cashController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.use(authenticate);

router.get('/status', requireRole(['admin', 'supervisor', 'cashier']), asyncHandler(getCashStatus));
router.post('/update', requireRole(['admin', 'supervisor', 'cashier']), asyncHandler(updateCashSettings));
router.post('/move', requireRole(['admin', 'supervisor']), asyncHandler(addCashMovement));
router.post('/close-shift', requireRole(['admin', 'supervisor', 'cashier']), asyncHandler(closeShift));

export default router;
