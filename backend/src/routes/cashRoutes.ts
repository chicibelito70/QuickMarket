import { Router } from 'express';
import { Router } from 'express';
import { getCashStatus, updateCashSettings, addCashMovement } from '../controllers/cashController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// Permitting all employees to handle cash operations based on client approval
// Solo admin y supervisor pueden configurar o mover caja manualmente
router.get('/status', authenticate, requireRole(['admin', 'supervisor', 'cashier']), getCashStatus);
router.post('/update', authenticate, requireRole(['admin', 'supervisor']), updateCashSettings);
router.post('/move', authenticate, requireRole(['admin', 'supervisor']), addCashMovement);


export default router;
