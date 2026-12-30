import { Router } from 'express';
import {
  createSlot,
  getMySlots,
  getDoctorSlots,
  updateSlot,
  deleteSlot,
} from '../controllers/slotController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { verifyOperator } from '../middleware/verifyRole.js';

const router = Router();

router.get('/doctor/:doctorId', getDoctorSlots);
router.get('/my', verifyAuth, verifyOperator, getMySlots);
router.post('/', verifyAuth, verifyOperator, createSlot);
router.patch('/:id', verifyAuth, verifyOperator, updateSlot);
router.delete('/:id', verifyAuth, verifyOperator, deleteSlot);

export default router;
