import { Router } from 'express';
import { createEmployee, updateEmployee } from '../controllers/employeesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// All employee routes require admin role
router.use(authenticate);
router.use(requireRole(['admin']));

// Endpoint for admin to create employees
router.post('/', authenticate, requireRole(['admin']), createEmployee);

// Endpoint for admin to update employees
router.patch('/:id', authenticate, requireRole(['admin']), updateEmployee);

export default router;
