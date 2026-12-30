import { Router } from 'express';
import { handleAiTriage } from '../controllers/aiController.js';

const router = Router();

router.post('/triage', handleAiTriage);

export default router;
