import api from './api';
import type { ApiResponse } from '../types/auth';
import type { CoreSubject, Topic, TopicStatus } from '../types/models';

export async function listSubjects() {
  const { data } = await api.get<
    ApiResponse<{
      subjects: CoreSubject[];
      overallPlacementPrep: number;
      branch: string | null;
      missingSuggestions: string[];
    }>
  >('/core-subjects');
  return data;
}

/** Adds the suggested subjects for the user's branch that they don't have yet. */
export async function applySuggestions() {
  const { data } = await api.post<ApiResponse<{ added: number }>>('/core-subjects/suggestions');
  return data;
}

export async function createSubject(payload: { name: string; topics?: string[] }) {
  const { data } = await api.post<ApiResponse<{ subject: CoreSubject }>>(
    '/core-subjects',
    payload
  );
  return data;
}

export async function updateSubject(id: string, payload: { name: string }) {
  const { data } = await api.patch<ApiResponse<{ subject: CoreSubject }>>(
    `/core-subjects/${id}`,
    payload
  );
  return data;
}

export async function deleteSubject(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/core-subjects/${id}`);
  return data;
}

export async function addTopic(
  subjectId: string,
  payload: {
    title: string;
    status?: TopicStatus;
    notes?: string;
    importantPoints?: string;
    resourceLinks?: string[];
    confidence?: number;
  }
) {
  const { data } = await api.post<ApiResponse<{ subject: CoreSubject }>>(
    `/core-subjects/${subjectId}/topics`,
    payload
  );
  return data;
}

export async function updateTopic(
  subjectId: string,
  topicId: string,
  payload: Partial<{
    title: string;
    status: TopicStatus;
    notes: string;
    importantPoints: string;
    resourceLinks: string[];
    confidence: number;
    incrementRevision: boolean;
  }>
) {
  const { data } = await api.patch<ApiResponse<{ subject: CoreSubject; topic: Topic }>>(
    `/core-subjects/${subjectId}/topics/${topicId}`,
    payload
  );
  return data;
}

export async function deleteTopic(subjectId: string, topicId: string) {
  const { data } = await api.delete<ApiResponse<{ subject: CoreSubject }>>(
    `/core-subjects/${subjectId}/topics/${topicId}`
  );
  return data;
}
