import api from './api';
import type { ApiResponse } from '../types/auth';
import type { Exam, ExamStatus, ExamType } from '../types/models';

export async function listExams(courseId?: string) {
  const { data } = await api.get<ApiResponse<{ exams: Exam[] }>>('/exams', {
    params: courseId ? { courseId } : undefined,
  });
  return data;
}

export async function createExam(payload: {
  course: string;
  title: string;
  type?: ExamType;
  date: string;
  syllabus?: string;
  notes?: string;
  status?: ExamStatus;
}) {
  const { data } = await api.post<ApiResponse<{ exam: Exam }>>('/exams', payload);
  return data;
}

export async function updateExam(
  id: string,
  payload: Partial<{
    title: string;
    type: ExamType;
    date: string;
    syllabus: string;
    notes: string;
    status: ExamStatus;
  }>
) {
  const { data } = await api.patch<ApiResponse<{ exam: Exam }>>(`/exams/${id}`, payload);
  return data;
}

export async function deleteExam(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/exams/${id}`);
  return data;
}
