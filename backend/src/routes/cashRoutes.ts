import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement, closeShift } from '../controllers/cashController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.get('/status', authenticate, requireRole(['admin', 'supervisor', 'cashier', 'master']), getCashStatus);
router.post('/update', authenticate, requireRole(['admin', 'supervisor', 'master']), updateCashSettings);
router.post('/move', authenticate, requireRole(['admin', 'supervisor', 'master']), addCashMovement);
router.post('/close-shift', authenticate, requireRole(['admin', 'supervisor', 'cashier', 'master']), closeShift);

export default router;
