import { Router } from 'express';
import { getOperatorAnalytics, getAdminAnalytics } from '../controllers/analyticsController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { verifyAdmin, verifyOperatorOrAdmin } from '../middleware/verifyRole.js';

const router = Router();

router.get('/operator', verifyAuth, verifyOperatorOrAdmin, getOperatorAnalytics);
router.get('/admin', verifyAuth, verifyAdmin, getAdminAnalytics);

export default router;
