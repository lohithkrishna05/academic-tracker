import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getAnalytics,
  getCalendar,
  getDashboard,
  searchAll,
} from '../controllers/dashboardController';

const router = Router();
router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/calendar', getCalendar);
router.get('/analytics', getAnalytics);
router.get('/search', searchAll);

export default router;
