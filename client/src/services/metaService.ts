import api from './api';
import type { ApiResponse } from '../types/auth';
import type {
  AnalyticsData,
  CalendarEvent,
  DashboardData,
  SearchResults,
} from '../types/models';

export async function getDashboard() {
  const { data } = await api.get<ApiResponse<DashboardData>>('/dashboard');
  return data;
}

export async function getCalendar(params?: { start?: string; end?: string }) {
  const { data } = await api.get<ApiResponse<{ events: CalendarEvent[] }>>('/calendar', {
    params,
  });
  return data;
}

export async function getAnalytics() {
  const { data } = await api.get<ApiResponse<AnalyticsData>>('/analytics');
  return data;
}

export async function searchAll(q: string) {
  const { data } = await api.get<ApiResponse<SearchResults>>('/search', {
    params: { q },
  });
  return data;
}
