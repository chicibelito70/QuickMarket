import { Router } from 'express';
import { createSale } from '../controllers/salesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Todas las rutas de ventas requieren sesión activa y un rol válido
router.use(authenticate, requireRole(['admin', 'supervisor', 'cashier']));

router.post('/', asyncHandler(createSale));

export default router;
