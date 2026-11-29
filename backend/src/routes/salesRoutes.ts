import { Router } from 'express';
import { createSale } from '../controllers/salesController';
import { authenticate } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Todas las rutas de ventas requieren autenticación
router.use(authenticate);

router.post('/', asyncHandler(createSale));

export default router;
