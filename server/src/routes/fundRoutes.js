import { Router } from 'express';
import { listFunds, createFund, updateFund, deleteFund } from '../controllers/fundController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/', listFunds);
router.post('/', createFund);
router.put('/:id', updateFund);
router.delete('/:id', deleteFund);

export default router;
