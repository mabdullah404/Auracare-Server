import { Router } from 'express';
import { submitContactTicket } from '../controllers/contactController.js';

const router = Router();

router.post('/', submitContactTicket);

export default router;
