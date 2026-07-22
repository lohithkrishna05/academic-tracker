import api from './api';
import type { ApiResponse } from '../types/auth';
import type {
  Assignment,
  AssignmentPriority,
  AssignmentStatus,
  AssignmentType,
} from '../types/models';

export async function listAssignments(params?: { courseId?: string; status?: string }) {
  const { data } = await api.get<ApiResponse<{ assignments: Assignment[] }>>('/assignments', {
    params,
  });
  return data;
}

export async function getAssignment(id: string) {
  const { data } = await api.get<ApiResponse<{ assignment: Assignment }>>(`/assignments/${id}`);
  return data;
}

export async function createAssignment(payload: {
  course: string;
  title: string;
  description?: string;
  type?: AssignmentType;
  dueDate: string;
  priority?: AssignmentPriority;
  status?: AssignmentStatus;
  notes?: string;
}) {
  const { data } = await api.post<ApiResponse<{ assignment: Assignment }>>(
    '/assignments',
    payload
  );
  return data;
}

export async function updateAssignment(
  id: string,
  payload: Partial<{
    title: string;
    description: string;
    type: AssignmentType;
    dueDate: string;
    priority: AssignmentPriority;
    status: AssignmentStatus;
    notes: string;
  }>
) {
  const { data } = await api.patch<ApiResponse<{ assignment: Assignment }>>(
    `/assignments/${id}`,
    payload
  );
  return data;
}

export async function deleteAssignment(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/assignments/${id}`);
  return data;
}
