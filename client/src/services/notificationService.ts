import api from './api';
import type { ApiResponse } from '../types/auth';
import type { Notification } from '../types/models';

export async function listNotifications() {
  const { data } = await api.get<
    ApiResponse<{ notifications: Notification[]; unreadCount: number }>
  >('/notifications');
  return data;
}

export async function markNotificationRead(id: string) {
  const { data } = await api.patch<ApiResponse<{ notification: Notification }>>(
    `/notifications/${id}/read`
  );
  return data;
}

export async function markAllNotificationsRead() {
  const { data } = await api.post<ApiResponse<null>>('/notifications/read-all');
  return data;
}

export async function deleteNotification(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/notifications/${id}`);
  return data;
}
