export interface User {
  id: string;
  email: string;
  name: string;
  profileImage: string;
  role: 'project_owner' | 'assignee';
  createdAt: Date;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  profileImage: string;
  role: 'project_owner' | 'assignee';
}

