import { Router } from 'express';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from '../controllers/departmentController.js';
import { verifyAuth } from '../middleware/verifyToken.js';
import { verifyAdmin } from '../middleware/verifyRole.js';

const router = Router();

router.get('/', getDepartments);
router.post('/', verifyAuth, verifyAdmin, createDepartment);
router.patch('/:id', verifyAuth, verifyAdmin, updateDepartment);
router.delete('/:id', verifyAuth, verifyAdmin, deleteDepartment);

export default router;
