import { Router } from 'express';
import { createEmployee, updateEmployee } from '../controllers/employeesController';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// ⚠️ Estas rutas todavía no exigen autenticación ni rol de admin (se corrige en la tarea 9).
router.post('/', asyncHandler(createEmployee));
router.patch('/:id', asyncHandler(updateEmployee));

export default router;
