import { Router } from 'express';
import { scanScreenshots, confirmScannedTransactions } from '../controllers/scannerController.js';
import { protect } from '../middleware/auth.js';
import { uploadScreenshots } from '../middleware/upload.js';

const router = Router();

router.use(protect);
router.post('/scan', uploadScreenshots.array('screenshots', 10), scanScreenshots);
router.post('/confirm', confirmScannedTransactions);

export default router;
