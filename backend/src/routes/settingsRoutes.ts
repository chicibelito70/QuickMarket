import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.get('/', authenticate, asyncHandler(getSettings));
router.patch('/', authenticate, requireRole(['admin']), asyncHandler(updateSettings));

export default router;
