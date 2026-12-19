import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  acceptRequest,
  deleteRequest,
  listConnections,
  removeFriend,
  searchUsers,
  sendRequest,
} from '../controllers/friendController';

const router = Router();
router.use(protect);

router.get('/', listConnections);
router.get('/search', searchUsers);
router.post(
  '/requests',
  [body('userId').isMongoId().withMessage('Valid user is required')],
  validate,
  sendRequest
);
router.post('/requests/:id/accept', acceptRequest);
router.delete('/requests/:id', deleteRequest);
router.delete('/:userId', removeFriend);

export default router;
