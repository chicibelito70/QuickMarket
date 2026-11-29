import { Router } from 'express';
import { createEmployee, updateEmployee } from '../controllers/employeesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Solo un administrador activo puede crear o editar empleados
router.use(authenticate, requireRole(['admin']));

router.post('/', asyncHandler(createEmployee));
router.patch('/:id', asyncHandler(updateEmployee));

export default router;
