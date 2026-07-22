import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createCourse,
  deleteCourse,
  getCourse,
  listCourses,
  updateCourse,
} from '../controllers/courseController';

const router = Router();
router.use(protect);

router.get('/', listCourses);
router.get('/:id', getCourse);
router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('code').trim().notEmpty(),
    body('semester').isMongoId().withMessage('Valid semester is required'),
  ],
  validate,
  createCourse
);
router.patch('/:id', updateCourse);
router.delete('/:id', deleteCourse);

export default router;
