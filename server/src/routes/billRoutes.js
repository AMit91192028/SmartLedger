import { Router } from 'express';
import { listBills, getBillById, generateBill, deleteBill } from '../controllers/billController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/', listBills);
router.get('/:id', getBillById);
router.post('/generate', generateBill);
router.delete('/:id', deleteBill);

export default router;
