export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
  isEmailVerified: boolean;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}
