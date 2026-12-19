import api from './api';
import type { ApiResponse, User } from '../types/auth';

export async function register(payload: {
  name: string;
  email: string;
  password: string;
  year: number;
  branch: string;
  rollNumber: string;
}) {
  const { data } = await api.post<
    ApiResponse<{ user: User; emailSent: boolean; retryAfter: number }>
  >('/auth/register', payload);
  return data;
}

export async function login(payload: {
  email: string;
  password: string;
  rememberMe?: boolean;
}) {
  const { data } = await api.post<ApiResponse<{ user: User; accessToken: string }>>(
    '/auth/login',
    payload
  );
  return data;
}

export async function logout() {
  const { data } = await api.post<ApiResponse<null>>('/auth/logout');
  return data;
}

export async function getMe() {
  const { data } = await api.get<ApiResponse<{ user: User }>>('/auth/me');
  return data;
}

export async function updateProfile(payload: {
  name?: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
}) {
  const { data } = await api.patch<ApiResponse<{ user: User }>>('/auth/profile', payload);
  return data;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}) {
  const { data } = await api.post<ApiResponse<null>>('/auth/change-password', payload);
  return data;
}

export async function forgotPassword(email: string) {
  const { data } = await api.post<ApiResponse<null>>('/auth/forgot-password', { email });
  return data;
}

export async function resetPassword(payload: { token: string; password: string }) {
  const { data } = await api.post<ApiResponse<null>>('/auth/reset-password', payload);
  return data;
}

export async function verifyEmail(payload: { email: string; otp: string }) {
  const { data } = await api.post<ApiResponse<null>>('/auth/verify-email', payload);
  return data;
}

export async function resendVerification(email: string) {
  const { data } = await api.post<ApiResponse<{ retryAfter: number }>>(
    '/auth/resend-verification',
    { email }
  );
  return data;
}
