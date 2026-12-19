import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  addTopic,
  applySuggestions,
  createSubject,
  deleteSubject,
  deleteTopic,
  listSubjects,
  updateSubject,
  updateTopic,
} from '../controllers/coreSubjectController';

const router = Router();
router.use(protect);

router.get('/', listSubjects);
router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Subject name is required').isLength({ max: 120 })],
  validate,
  createSubject
);
router.post('/suggestions', applySuggestions);
router.patch(
  '/:id',
  [body('name').trim().notEmpty().withMessage('Subject name is required').isLength({ max: 120 })],
  validate,
  updateSubject
);
router.delete('/:id', deleteSubject);
router.post('/:id/topics', [body('title').trim().notEmpty()], validate, addTopic);
router.patch('/:id/topics/:topicId', updateTopic);
router.delete('/:id/topics/:topicId', deleteTopic);

export default router;
