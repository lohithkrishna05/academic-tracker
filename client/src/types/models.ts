export type AssignmentStatus = 'todo' | 'in_progress' | 'submitted' | 'graded' | 'missed';
export type AssignmentPriority = 'low' | 'medium' | 'high';
export type AssignmentType = 'assignment' | 'quiz' | 'lab' | 'project' | 'exam' | 'other';
export type ExamType = 'mid' | 'end' | 'quiz' | 'viva' | 'practical' | 'surprise';
export type ExamStatus = 'upcoming' | 'completed' | 'missed';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type PipelineStatus =
  | 'wishlist'
  | 'applied'
  | 'oa'
  | 'interview'
  | 'hr'
  | 'offer'
  | 'joined'
  | 'rejected';
export type TopicStatus = 'not_started' | 'in_progress' | 'completed';
export type NotificationType =
  | 'assignment'
  | 'exam'
  | 'attendance'
  | 'placement'
  | 'friend'
  | 'system';

export interface Semester {
  _id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  isArchived: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Course {
  _id: string;
  semester: string | { _id: string; name: string; isArchived?: boolean };
  name: string;
  code: string;
  faculty?: string;
  credits: number;
  classroom?: string;
  colorTag: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseRef {
  _id: string;
  name: string;
  code?: string;
  colorTag?: string;
}

export interface AssignmentFile {
  originalName: string;
  filename: string;
  path: string;
  mimetype: string;
  size: number;
}

export interface Assignment {
  _id: string;
  course: string | CourseRef;
  title: string;
  description?: string;
  type: AssignmentType;
  dueDate: string;
  priority: AssignmentPriority;
  status: AssignmentStatus;
  notes?: string;
  files: AssignmentFile[];
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceEntry {
  _id?: string;
  date: string;
  status: AttendanceStatus;
  note?: string;
}

export interface Attendance {
  _id: string;
  course: string;
  classesAttended: number;
  totalClasses: number;
  targetPercent: number;
  history: AttendanceEntry[];
  percent?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Exam {
  _id: string;
  course: string | CourseRef;
  title: string;
  type: ExamType;
  date: string;
  syllabus?: string;
  notes?: string;
  status: ExamStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewNote {
  _id?: string;
  date?: string;
  questionsAsked?: string;
  mistakes?: string;
  learning?: string;
  resources?: string;
}

export interface Application {
  _id: string;
  company: string;
  role: string;
  packageLpa?: number;
  location?: string;
  eligibility?: string;
  applyLink?: string;
  deadline?: string;
  status: PipelineStatus;
  notes?: string;
  resumeNotes?: string;
  atsScore?: number;
  interviewNotes: InterviewNote[];
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  _id: string;
  title: string;
  status: TopicStatus;
  notes?: string;
  importantPoints?: string;
  revisionCount: number;
  resourceLinks: string[];
  confidence: number;
}

export interface CoreSubject {
  _id: string;
  name: string;
  isCustom: boolean;
  topics: Topic[];
  progressPercent?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  _id: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  relatedId?: string;
  relatedModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeadlineItem {
  id: string;
  title: string;
  date: string;
  remainingDays: number;
  priority: AssignmentPriority;
  status: string;
  kind: string;
  source: 'assignment' | 'exam' | 'placement';
  course: CourseRef | null;
}

export interface OverallProgress {
  semesterCompletion: number;
  assignmentCompletion: number;
  attendanceProgress: number;
  placementPrepProgress: number;
  activeSemesters: number;
  courseCount: number;
}

export interface DashboardData {
  upcomingDeadlines: DeadlineItem[];
  overallProgress: OverallProgress;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: string;
  source: 'assignment' | 'exam' | 'placement';
  color: string;
}

export interface AnalyticsData {
  assignmentCompletion: number;
  assignmentByStatus: { status: string; count: number }[];
  attendanceByCourse: {
    courseId: string;
    courseName: string;
    percent: number;
    target: number;
  }[];
  placementPipeline: { status: string; count: number }[];
  coreSubjectProgress: { name: string; percent: number }[];
  semesterProgress: { id: string; name: string; courseCount: number }[];
}

export interface SearchNote {
  _id: string;
  title: string;
  content?: string;
  course?: string;
}

export interface SearchTopicHit {
  subjectId: string;
  subjectName: string;
  topicId: string;
  title: string;
  status: TopicStatus;
}

export interface SearchResults {
  courses: Course[];
  assignments: Assignment[];
  topics: SearchTopicHit[];
  notes: SearchNote[];
  companies: Application[];
}

export interface SemesterStats {
  courseCount: number;
  assignmentCompletion: number;
  attendancePercent: number;
}

export interface SemesterDetailData {
  semester: Semester;
  courses: Course[];
  stats: SemesterStats;
}

export interface CourseDetailData {
  course: Course;
  attendance: Attendance | null;
  counts: { assignments: number; exams: number; notes: number };
}

export type AttendanceRecordStatus =
  | 'pending'
  | 'present'
  | 'absent'
  | 'cancelled'
  | 'holiday'
  | 'extra';

export interface AttendanceRecord {
  _id: string;
  course: string | CourseRef;
  semester?: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AttendanceRecordStatus;
  conducted: boolean;
  isExtra?: boolean;
  note?: string;
  markedAt?: string;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  conducted: number;
  cancelled: number;
  pending: number;
  percent: number;
  targetPercent: number;
  needNextN: number;
  skipCapacity: number;
  risk: 'safe' | 'warning' | 'critical';
}

export interface TimetableEntry {
  _id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  course: string;
  faculty?: string;
  room?: string;
}

export interface Timetable {
  _id: string;
  semester: string;
  version: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive?: boolean;
  name?: string;
  source?: 'pdf' | 'image' | 'excel' | 'manual';
  sourceType?: 'pdf' | 'image' | 'excel' | 'manual';
  fileUrl?: string;
  entries: TimetableEntry[];
  createdAt: string;
}

export interface Holiday {
  _id: string;
  name: string;
  date: string;
  type: 'national' | 'college' | 'break' | 'festival' | 'other';
  semester?: string;
}
