import api from './api';
import type { ApiResponse } from '../types/auth';
import type {
  Attendance,
  AttendanceStatus,
  AttendanceRecord,
  AttendanceSummary,
  Holiday,
  Timetable,
} from '../types/models';

export async function getAttendance(courseId: string) {
  const { data } = await api.get<ApiResponse<{ attendance: Attendance }>>(
    `/attendance/${courseId}`
  );
  return data;
}

export async function updateAttendance(
  courseId: string,
  payload: {
    classesAttended?: number;
    totalClasses?: number;
    targetPercent?: number;
  }
) {
  const { data } = await api.put<ApiResponse<{ attendance: Attendance }>>(
    `/attendance/${courseId}`,
    payload
  );
  return data;
}

export async function addAttendanceEntry(
  courseId: string,
  payload: { date?: string; status: AttendanceStatus; note?: string }
) {
  const { data } = await api.post<ApiResponse<{ attendance: Attendance }>>(
    `/attendance/${courseId}/entries`,
    payload
  );
  return data;
}

export async function getTodayClasses(params?: { date?: string; semesterId?: string }) {
  const { data } = await api.get<
    ApiResponse<{
      date: string;
      classes: {
        record: AttendanceRecord;
        course: { _id: string; name: string; code?: string; colorTag?: string } | null;
        faculty?: string;
        room?: string;
        version?: number;
      }[];
      extras: AttendanceRecord[];
    }>
  >('/attendance/today', { params });
  return data;
}

export async function markClass(
  recordId: string,
  payload: { conducted?: boolean; attended?: boolean; status?: string; note?: string }
) {
  const { data } = await api.patch<
    ApiResponse<{ record: AttendanceRecord; summary: AttendanceSummary }>
  >(`/attendance/records/${recordId}`, payload);
  return data;
}

export async function addExtraClass(payload: {
  courseId: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  attended?: boolean;
  note?: string;
}) {
  const { data } = await api.post<
    ApiResponse<{ record: AttendanceRecord; summary: AttendanceSummary }>
  >('/attendance/extra', payload);
  return data;
}

export async function getCourseSmartAttendance(courseId: string) {
  const { data } = await api.get<
    ApiResponse<{
      summary: AttendanceSummary;
      records: AttendanceRecord[];
      attendance: Attendance;
      insights: string[];
    }>
  >(`/attendance/course/${courseId}/smart`);
  return data;
}

export async function updateAttendanceTarget(courseId: string, targetPercent: number) {
  const { data } = await api.patch<ApiResponse<{ summary: AttendanceSummary }>>(
    `/attendance/course/${courseId}/target`,
    { targetPercent }
  );
  return data;
}

export async function getAttendanceHistory(courseId: string, month?: string) {
  const { data } = await api.get<ApiResponse<{ records: AttendanceRecord[]; month: string }>>(
    `/attendance/course/${courseId}/history`,
    { params: { month } }
  );
  return data;
}

export async function getAttendanceTrends(courseId: string) {
  const { data } = await api.get<
    ApiResponse<{ trend: { date: string; percent: number; present: number; conducted: number }[] }>
  >(`/attendance/course/${courseId}/trends`);
  return data;
}

export async function listTimetables(semesterId?: string) {
  const { data } = await api.get<ApiResponse<{ timetables: Timetable[] }>>(
    '/attendance/timetables',
    { params: semesterId ? { semesterId } : undefined }
  );
  return data;
}

export async function getTimetable(id: string) {
  const { data } = await api.get<ApiResponse<{ timetable: Timetable }>>(
    `/attendance/timetables/${id}`
  );
  return data;
}

export async function createTimetable(formData: FormData) {
  const { data } = await api.post<ApiResponse<{ timetable: Timetable }>>(
    '/attendance/timetables',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}

export async function updateTimetableEntries(
  id: string,
  payload: { entries?: unknown[]; effectiveFrom?: string; effectiveTo?: string | null }
) {
  const { data } = await api.patch<ApiResponse<{ timetable: Timetable }>>(
    `/attendance/timetables/${id}`,
    payload
  );
  return data;
}

export async function listHolidays(semesterId?: string) {
  const { data } = await api.get<ApiResponse<{ holidays: Holiday[] }>>('/attendance/holidays', {
    params: semesterId ? { semesterId } : undefined,
  });
  return data;
}

export async function createHoliday(payload: {
  name: string;
  date: string;
  type?: string;
  semester?: string;
  semesterId?: string;
}) {
  const { data } = await api.post<ApiResponse<{ holiday: Holiday }>>('/attendance/holidays', {
    name: payload.name,
    date: payload.date,
    type: payload.type,
    semester: payload.semester || payload.semesterId,
  });
  return data;
}

export async function deleteHoliday(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/attendance/holidays/${id}`);
  return data;
}

// ---- Timetable assistant ----

export interface DetectedSubject {
  key: string;
  code: string;
  name: string;
  faculty?: string;
  room?: string;
  type?: 'theory' | 'lab' | 'tutorial';
  credits?: number;
}

export interface DetectedSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectKey: string;
  faculty?: string;
  room?: string;
}

export async function getTimetableAiStatus() {
  const { data } = await api.get<ApiResponse<{ configured: boolean }>>(
    '/attendance/timetables/ai/status'
  );
  return data;
}

export async function analyzeTimetable(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await api.post<
    ApiResponse<{ subjects: DetectedSubject[]; slots: DetectedSlot[]; warnings: string[] }>
  >('/attendance/timetables/ai/analyze', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120_000,
  });
  return data;
}

export async function importTimetable(payload: {
  semesterId: string;
  effectiveFrom?: string;
  sourceType?: 'pdf' | 'image';
  subjects: (DetectedSubject & { include: boolean })[];
  slots: DetectedSlot[];
}) {
  const { data } = await api.post<
    ApiResponse<{ timetable: Timetable | null; created: string[]; reused: string[]; classCount: number }>
  >('/attendance/timetables/ai/import', payload);
  return data;
}
