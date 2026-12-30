import { Router } from 'express';
import {
  createAppointment,
  getMyAppointments,
  getOperatorAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  issuePrescription,
} from '../controllers/appointmentController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { requireRole, verifyOperatorOrAdmin } from '../middleware/verifyRole.js';

const router = Router();

router.post('/', verifyAuth, requireRole('USER', 'ADMIN'), createAppointment);
router.get('/my', verifyAuth, getMyAppointments);
router.get('/operator', verifyAuth, verifyOperatorOrAdmin, getOperatorAppointments);
router.patch('/:id/cancel', verifyAuth, cancelAppointment);
router.patch('/:id/status', verifyAuth, verifyOperatorOrAdmin, updateAppointmentStatus);
router.patch('/:id/prescription', verifyAuth, verifyOperatorOrAdmin, issuePrescription);

export default router;
