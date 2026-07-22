import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  addTopic,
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
router.post('/', [body('name').trim().notEmpty()], validate, createSubject);
router.patch('/:id', updateSubject);
router.delete('/:id', deleteSubject);
router.post('/:id/topics', [body('title').trim().notEmpty()], validate, addTopic);
router.patch('/:id/topics/:topicId', updateTopic);
router.delete('/:id/topics/:topicId', deleteTopic);

export default router;
