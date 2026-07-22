import { Router } from 'express';
import { protect } from '../middleware/auth';
import {
  getDashboardWidgets,
  updateDashboardWidgets,
} from '../controllers/settingsController';

const router = Router();
router.use(protect);

router.get('/dashboard-widgets', getDashboardWidgets);
router.patch('/dashboard-widgets', updateDashboardWidgets);

export default router;
