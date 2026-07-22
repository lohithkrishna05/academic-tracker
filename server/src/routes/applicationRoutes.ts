import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  addInterviewNote,
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  updateApplication,
} from '../controllers/applicationController';

const router = Router();
router.use(protect);

router.get('/', listApplications);
router.get('/:id', getApplication);
router.post(
  '/',
  [body('company').trim().notEmpty(), body('role').trim().notEmpty()],
  validate,
  createApplication
);
router.patch('/:id', updateApplication);
router.post('/:id/interview-notes', addInterviewNote);
router.delete('/:id', deleteApplication);

export default router;
