import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  deleteNotification,
  listNotifications,
  markAllRead,
  markRead,
} from '../controllers/notificationController';

const router = Router();
router.use(protect);

router.get('/', listNotifications);
router.patch('/:id/read', markRead);
router.post('/read-all', markAllRead);
router.delete('/:id', deleteNotification);

export default router;
