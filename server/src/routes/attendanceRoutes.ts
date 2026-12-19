import { Router } from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { timetableUpload, upload } from '../middleware/upload';
import rateLimit from 'express-rate-limit';
import {
  analyzeTimetable,
  importTimetable,
  timetableAiStatus,
} from '../controllers/timetableAiController';
import {
  addExtraClass,
  createHoliday,
  createTimetable,
  deleteHoliday,
  getAttendanceHistory,
  getAttendanceTrends,
  getCourseSmartAttendance,
  getTimetable,
  getTodayClasses,
  listHolidays,
  listTimetables,
  markClass,
  updateTarget,
  updateTimetableEntries,
} from '../controllers/smartAttendanceController';
import {
  addAttendanceEntry,
  getAttendance,
  updateAttendance,
} from '../controllers/attendanceController';

const router = Router();
router.use(protect);

// Smart attendance
router.get('/today', getTodayClasses);
router.patch('/records/:id', markClass);
router.post('/extra', addExtraClass);
router.get('/course/:courseId/smart', getCourseSmartAttendance);
router.patch(
  '/course/:courseId/target',
  [body('targetPercent').isFloat({ min: 0, max: 100 })],
  validate,
  updateTarget
);
router.get('/course/:courseId/history', getAttendanceHistory);
router.get('/course/:courseId/trends', getAttendanceTrends);

// Timetable assistant (registered before /timetables/:id so the paths don't collide)
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String((req as { user?: { _id: unknown } }).user?._id ?? 'anon'),
  message: { success: false, message: 'Too many timetable analyses. Try again later.' },
});
router.get('/timetables/ai/status', timetableAiStatus);
router.post('/timetables/ai/analyze', aiLimiter, timetableUpload.single('file'), analyzeTimetable);
router.post('/timetables/ai/import', importTimetable);

// Timetables
router.get('/timetables', listTimetables);
router.get('/timetables/:id', getTimetable);
router.post('/timetables', upload.single('file'), createTimetable);
router.patch('/timetables/:id', updateTimetableEntries);

// Holidays
router.get('/holidays', listHolidays);
router.post(
  '/holidays',
  [body('name').trim().notEmpty(), body('date').notEmpty()],
  validate,
  createHoliday
);
router.delete('/holidays/:id', deleteHoliday);

// Legacy simple attendance (kept for compatibility)
router.get('/:courseId', getAttendance);
router.put('/:courseId', updateAttendance);
router.post(
  '/:courseId/entries',
  [body('status').isIn(['present', 'absent', 'late', 'excused'])],
  validate,
  addAttendanceEntry
);

export default router;
