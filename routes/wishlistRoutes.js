import { Router } from 'express';
import { getMyWishlist, toggleWishlist } from '../controllers/wishlistController.js';
import { verifyAuth } from '../middleware/verifyToken.js';

const router = Router();

router.get('/', verifyAuth, getMyWishlist);
router.post('/toggle/:doctorId', verifyAuth, toggleWishlist);

export default router;
