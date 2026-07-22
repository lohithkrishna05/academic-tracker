import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import {
  createAssignment,
  deleteAssignment,
  getAssignment,
  listAssignments,
  updateAssignment,
} from '../controllers/assignmentController';

const router = Router();
router.use(protect);

router.get('/', listAssignments);
router.get('/:id', getAssignment);
router.post(
  '/',
  upload.array('files', 5),
  [
    body('title').trim().notEmpty(),
    body('course').notEmpty(),
    body('dueDate').notEmpty(),
  ],
  validate,
  createAssignment
);
router.patch('/:id', upload.array('files', 5), updateAssignment);
router.delete('/:id', deleteAssignment);

export default router;
