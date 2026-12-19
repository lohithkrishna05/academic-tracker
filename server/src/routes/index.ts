import { Router } from 'express';
import authRoutes from './authRoutes';
import semesterRoutes from './semesterRoutes';
import courseRoutes from './courseRoutes';
import assignmentRoutes from './assignmentRoutes';
import attendanceRoutes from './attendanceRoutes';
import examRoutes from './examRoutes';
import applicationRoutes from './applicationRoutes';
import coreSubjectRoutes from './coreSubjectRoutes';
import notificationRoutes from './notificationRoutes';
import metaRoutes from './metaRoutes';
import settingsRoutes from './settingsRoutes';
import friendRoutes from './friendRoutes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, message: 'Academic Tracker API is running' });
});

router.use('/auth', authRoutes);
router.use('/semesters', semesterRoutes);
router.use('/courses', courseRoutes);
router.use('/assignments', assignmentRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/exams', examRoutes);
router.use('/applications', applicationRoutes);
router.use('/core-subjects', coreSubjectRoutes);
router.use('/notifications', notificationRoutes);
router.use('/settings', settingsRoutes);
router.use('/friends', friendRoutes);
router.use('/', metaRoutes);

export default router;
