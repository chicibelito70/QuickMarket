import { Router } from 'express';
import { createEmployee } from '../controllers/employeesController';

const router = Router();

// Endpoint for admin to create employees
router.post('/', createEmployee);

export default router;
