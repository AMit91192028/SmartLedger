import { Router } from 'express';
import {
  updateProfile,
  exportUserData,
  deleteAllFinancialData,
} from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.put('/profile', updateProfile);
router.get('/export', exportUserData);
router.delete('/financial-data', deleteAllFinancialData);

export default router;
