import { Router } from 'express';
import { body, param } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  archiveSemester,
  compareSemestersHandler,
  createSemester,
  deleteSemester,
  getArchivedAnalytics,
  getSemester,
  listSemesters,
  unarchiveSemester,
  updateSemester,
} from '../controllers/semesterController';

const router = Router();
router.use(protect);

router.get('/', listSemesters);
router.get('/archived/analytics', getArchivedAnalytics);
router.get('/compare', compareSemestersHandler);
router.get('/:id', getSemester);
router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Name is required')],
  validate,
  createSemester
);
router.patch('/:id', updateSemester);
router.post('/:id/archive', archiveSemester);
router.post('/:id/unarchive', unarchiveSemester);
router.delete('/:id', [param('id').isMongoId()], validate, deleteSemester);

export default router;
