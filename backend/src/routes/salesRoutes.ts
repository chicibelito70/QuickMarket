import { Router } from 'express';
import { createSale } from '../controllers/salesController';
import { authenticate } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Todas las rutas de ventas requieren autenticación
router.use(authenticate);
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// All sales routes require authentication and proper role
router.use(authenticate, requireRole(['admin', 'supervisor', 'cashier']));

router.post('/', asyncHandler(createSale));

export default router;
