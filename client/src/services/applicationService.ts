import api from './api';
import type { ApiResponse } from '../types/auth';
import type { Application, InterviewNote, PipelineStatus } from '../types/models';

export async function listApplications(status?: PipelineStatus) {
  const { data } = await api.get<ApiResponse<{ applications: Application[] }>>('/applications', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function getApplication(id: string) {
  const { data } = await api.get<ApiResponse<{ application: Application }>>(
    `/applications/${id}`
  );
  return data;
}

export async function createApplication(payload: {
  company: string;
  role: string;
  packageLpa?: number;
  location?: string;
  eligibility?: string;
  applyLink?: string;
  deadline?: string;
  status?: PipelineStatus;
  notes?: string;
  resumeNotes?: string;
  atsScore?: number;
}) {
  const { data } = await api.post<ApiResponse<{ application: Application }>>(
    '/applications',
    payload
  );
  return data;
}

export async function updateApplication(
  id: string,
  payload: Partial<{
    company: string;
    role: string;
    packageLpa: number;
    location: string;
    eligibility: string;
    applyLink: string;
    deadline: string;
    status: PipelineStatus;
    notes: string;
    resumeNotes: string;
    atsScore: number;
  }>
) {
  const { data } = await api.patch<ApiResponse<{ application: Application }>>(
    `/applications/${id}`,
    payload
  );
  return data;
}

export async function addInterviewNote(id: string, payload: InterviewNote) {
  const { data } = await api.post<ApiResponse<{ application: Application }>>(
    `/applications/${id}/interview-notes`,
    payload
  );
  return data;
}

export async function deleteApplication(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/applications/${id}`);
  return data;
}
