import api from './api';
import type { ApiResponse } from '../types/auth';

export interface FriendProfile {
  id: string;
  name: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
}

export type Relation = 'none' | 'friends' | 'outgoing' | 'incoming';

export interface FriendRequest {
  id: string;
  user: FriendProfile;
  createdAt: string;
}

export interface ConnectionsData {
  friends: (FriendProfile & { connectionId: string; since?: string })[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export async function listConnections() {
  const { data } = await api.get<ApiResponse<ConnectionsData>>('/friends');
  return data;
}

export async function searchUsers(q: string) {
  const { data } = await api.get<
    ApiResponse<{ users: (FriendProfile & { relation: Relation; connectionId?: string })[] }>
  >('/friends/search', { params: { q } });
  return data;
}

export async function sendFriendRequest(userId: string) {
  const { data } = await api.post<ApiResponse<{ relation: Relation }>>('/friends/requests', {
    userId,
  });
  return data;
}

export async function acceptFriendRequest(id: string) {
  const { data } = await api.post<ApiResponse<null>>(`/friends/requests/${id}/accept`);
  return data;
}

/** Declines an incoming request or cancels an outgoing one. */
export async function deleteFriendRequest(id: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/friends/requests/${id}`);
  return data;
}

export async function removeFriend(userId: string) {
  const { data } = await api.delete<ApiResponse<null>>(`/friends/${userId}`);
  return data;
}
