import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createExam, deleteExam, listExams, updateExam } from '../controllers/examController';

const router = Router();
router.use(protect);

router.get('/', listExams);
router.post(
  '/',
  [body('title').trim().notEmpty(), body('course').notEmpty(), body('date').notEmpty()],
  validate,
  createExam
);
router.patch('/:id', updateExam);
router.delete('/:id', deleteExam);

export default router;
