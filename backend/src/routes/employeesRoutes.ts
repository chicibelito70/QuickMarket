import { Router } from 'express';
import { createEmployee, updateEmployee } from '../controllers/employeesController';

const router = Router();

// Endpoint for admin to create employees
router.post('/', createEmployee);

// Endpoint for admin to update employees
router.patch('/:id', updateEmployee);

export default router;
