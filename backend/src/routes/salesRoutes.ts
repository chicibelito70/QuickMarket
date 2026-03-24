import { Router } from 'express';
import * as salesController from '../controllers/salesController';

const router = Router();

router.post('/', salesController.createSale);

export default router;
