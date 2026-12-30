import { Router } from 'express';
import {
  getMyProfile,
  updateMyProfile,
  onboardOperatorProfile,
} from '../controllers/userController.js';
import { verifyAuth } from '../middleware/verifyToken.js';

const router = Router();

router.get('/', verifyAuth, getMyProfile);
router.patch('/', verifyAuth, updateMyProfile);
router.post('/operator-onboarding', verifyAuth, onboardOperatorProfile);

export default router;
