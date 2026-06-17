import { Router } from 'express';
import { createEmployee, updateEmployee } from '../controllers/employeesController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// All employee routes require admin or master role
router.use(authenticate);
router.use(requireRole(['admin', 'master']));

// Endpoint for admin or master to create employees
router.post('/', authenticate, requireRole(['admin', 'master']), createEmployee);

// Endpoint for admin or master to update employees
router.patch('/:id', authenticate, requireRole(['admin', 'master']), updateEmployee);

export default router;
