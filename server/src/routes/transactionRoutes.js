import { Router } from 'express';
import {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from '../controllers/transactionController.js';
import { protect } from '../middleware/auth.js';
import { uploadScreenshots } from '../middleware/upload.js';

const router = Router();

router.use(protect);
router.get('/', listTransactions);
router.post('/', uploadScreenshots.single('screenshot'), createTransaction);
router.put('/:id', uploadScreenshots.single('screenshot'), updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
