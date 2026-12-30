import { Router } from 'express';
import {
  getAllUsers,
  updateUserRole,
  toggleUserSuspension,
  getAllDoctorsForAdmin,
  updateDoctorVerification,
  getAllBookingsForAdmin,
  getAllTransactionsForAdmin,
} from '../controllers/adminController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { verifyAdmin } from '../middleware/verifyRole.js';

const router = Router();

router.use(verifyAuth, verifyAdmin);

router.get('/users', getAllUsers);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/suspend', toggleUserSuspension);

router.get('/doctors', getAllDoctorsForAdmin);
router.patch('/doctors/:id/verify', updateDoctorVerification);

router.get('/bookings', getAllBookingsForAdmin);
router.get('/transactions', getAllTransactionsForAdmin);

export default router;
