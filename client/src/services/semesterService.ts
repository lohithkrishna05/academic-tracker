import api from './api';
import type { ApiResponse } from '../types/auth';
import type { Semester, SemesterDetailData } from '../types/models';

export async function listSemesters(includeArchived = false) {
  const { data } = await api.get<ApiResponse<{ semesters: Semester[] }>>('/semesters', {
    params: { includeArchived: includeArchived ? 'true' : undefined },
  });
  return data;
}

export async function getSemester(id: string) {
  const { data } = await api.get<ApiResponse<SemesterDetailData>>(`/semesters/${id}`);
  return data;
}

export async function createSemester(payload: {
  name: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
}) {
  const { data } = await api.post<ApiResponse<{ semester: Semester }>>('/semesters', payload);
  return data;
}

export async function updateSemester(
  id: string,
  payload: Partial<{ name: string; startDate: string; endDate: string; notes: string }>
) {
  const { data } = await api.patch<ApiResponse<{ semester: Semester }>>(
    `/semesters/${id}`,
    payload
  );
  return data;
}

export async function archiveSemester(id: string) {
  const { data } = await api.post<ApiResponse<{ semester: Semester }>>(`/semesters/${id}/archive`);
  return data;
}

export async function unarchiveSemester(id: string) {
  const { data } = await api.post<ApiResponse<{ semester: Semester }>>(
    `/semesters/${id}/unarchive`
  );
  return data;
}

export async function deleteSemester(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/semesters/${id}`);
  return data;
}
