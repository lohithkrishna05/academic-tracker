import api from './api';
import type { ApiResponse, User } from '../types/auth';

export async function register(payload: {
  name: string;
  email: string;
  password: string;
}) {
  const { data } = await api.post<ApiResponse<{ user: User; accessToken: string }>>(
    '/auth/register',
    payload
  );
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

export async function updateProfile(payload: { name?: string; avatar?: string }) {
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

export async function verifyEmail(token: string) {
  const { data } = await api.post<ApiResponse<null>>('/auth/verify-email', { token });
  return data;
}

export async function resendVerification() {
  const { data } = await api.post<ApiResponse<null>>('/auth/resend-verification');
  return data;
}
