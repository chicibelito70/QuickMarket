import { Router } from 'express';

import { getCashStatus, updateCashSettings, addCashMovement, closeShift } from '../controllers/cashController';

import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement } from '../controllers/cashController';

import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();


router.get('/status', authenticate, getCashStatus);
router.post('/update', authenticate, requireRole(['admin', 'supervisor']), updateCashSettings);
router.post('/move', authenticate, requireRole(['admin', 'supervisor']), addCashMovement);
router.post('/close-shift', authenticate, requireRole(['admin', 'supervisor', 'cashier']), closeShift);

// Solo admin y supervisor pueden configurar o mover caja manualmente
router.get('/status', authenticate, requireRole(['admin', 'supervisor', 'cashier']), getCashStatus);
router.post('/update', authenticate, requireRole(['admin', 'supervisor']), updateCashSettings);
router.post('/move', authenticate, requireRole(['admin', 'supervisor']), addCashMovement);



export default router;
