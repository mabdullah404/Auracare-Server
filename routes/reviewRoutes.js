import { Router } from 'express';
import { createReview, getTestimonials } from '../controllers/reviewController.js';
import { verifyAuth } from '../middleware/verifyToken.js';

const router = Router();

router.get('/testimonials', getTestimonials);
router.post('/', verifyAuth, createReview);

export default router;
