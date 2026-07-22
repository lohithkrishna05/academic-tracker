import api from './api';
import type { ApiResponse } from '../types/auth';
import type { Course, CourseDetailData } from '../types/models';

export async function listCourses(semesterId?: string) {
  const { data } = await api.get<ApiResponse<{ courses: Course[] }>>('/courses', {
    params: semesterId ? { semesterId } : undefined,
  });
  return data;
}

export async function getCourse(id: string) {
  const { data } = await api.get<ApiResponse<CourseDetailData>>(`/courses/${id}`);
  return data;
}

export async function createCourse(payload: {
  semester: string;
  name: string;
  code: string;
  faculty?: string;
  credits?: number;
  classroom?: string;
  colorTag?: string;
}) {
  const { data } = await api.post<ApiResponse<{ course: Course }>>('/courses', payload);
  return data;
}

export async function updateCourse(
  id: string,
  payload: Partial<{
    semester: string;
    name: string;
    code: string;
    faculty: string;
    credits: number;
    classroom: string;
    colorTag: string;
  }>
) {
  const { data } = await api.patch<ApiResponse<{ course: Course }>>(`/courses/${id}`, payload);
  return data;
}

export async function deleteCourse(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/courses/${id}`);
  return data;
}
