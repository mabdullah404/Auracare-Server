import { Router } from 'express';
import {
  getSpecialists,
  getFeaturedSpecialists,
  getSpecialistById,
  getMySpecialistProfile,
  updateMySpecialistProfile,
} from '../controllers/specialistController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { verifyOperator } from '../middleware/verifyRole.js';

const router = Router();

router.get('/', getSpecialists);
router.get('/featured', getFeaturedSpecialists);
router.get('/me/profile', verifyAuth, verifyOperator, getMySpecialistProfile);
router.patch('/me/profile', verifyAuth, verifyOperator, updateMySpecialistProfile);
router.get('/:id', getSpecialistById);

export default router;
