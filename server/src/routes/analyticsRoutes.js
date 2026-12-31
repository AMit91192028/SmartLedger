import { Router } from 'express';
import { getDashboardSummary, getAnalyticsReport } from '../controllers/analyticsController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/dashboard', getDashboardSummary);
router.get('/report', getAnalyticsReport);

export default router;
