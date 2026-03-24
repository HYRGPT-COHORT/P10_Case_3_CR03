export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type IssueStatus = 'TO_DO' | 'DEVELOPMENT' | 'TESTING' | 'COMPLETED';
export type IssueType = 'TASK' | 'BUG' | 'STORY';

export interface Issue {
  id: string;
  title: string;
  description: string;
  project?: number | { id: number }; // Backend returns project as number or object
  projectId: string;
  projectName?: string;
  assigneeId?: string;
  assigneeName?: string;
  reporterId: string;
  reporterName?: string;
  createdBy?: string | number;
  status: IssueStatus;
  priority: IssuePriority;
  type: IssueType;
  sprint?: number;
  storyPoints?: number;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
}

export interface CreateIssueRequest {
  summary: string;
  description: string;
  project: number;
  createdBy: number;
  assignee?: number;
  priority: IssuePriority;
  type: IssueType;
  sprint?: string;
  storyPoint?: number;
  tags?: string;
  status: IssueStatus;
}

export interface UpdateIssueRequest {
  summary?: string;
  description?: string;
  assignee?: number;
  createdBy?: number;
  status?: IssueStatus;
  priority?: IssuePriority;
  type?: IssueType;
  sprint?: string;
  storyPoint?: number;
  tags?: string;
  project?: number;
}