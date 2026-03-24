export interface Project {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  ownerName?: string;
  startDate?: Date;
  endDate?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  issueCount?: number;
  status?: 'active' | 'completed' | 'archived';
}

export interface CreateProjectRequest {
  projectName: string;
  projectOwner: number;
  startDate: string;
  endDate: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  status?: 'active' | 'completed' | 'archived';
  startDate?: Date;
  endDate?: Date;
}