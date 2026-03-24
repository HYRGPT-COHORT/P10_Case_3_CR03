import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, map, tap } from 'rxjs';
import { CreateIssueRequest, Issue, UpdateIssueRequest } from '../../shared/models';

interface RawIssue {
  id?: number | string;
  issueId?: number | string;
  summary?: string;
  title?: string;
  description?: string;
  project?: number | string;
  projectId?: number | string;
  project_id?: number | string;
  projectName?: string;
  createdBy?: number | string;
  reporterId?: number | string;
  assignee?: number | string;
  assigneeId?: number | string;
  assigneeName?: string;
  reporterName?: string;
  status?: string;
  issueStatus?: string;
  priority?: string;
  issuePriority?: string;
  type?: string;
  issueType?: string;
  createdOn?: string;
  created_on?: string;
  lastUpdated?: string;
  updatedAt?: string;
  dueDate?: string;
  due_date?: string;
  profileImage?: string;
  assigneeProfile?: string;
  tags?: string | string[];
  tagList?: string[];
  sprint?: number | string;
  storyPoints?: number | string;
  story_points?: number | string;
  storyPoint?: number | string;
}

@Injectable({
  providedIn: 'root'
})
export class IssueService {
  // Base URL for all issue-related APIs.
  private readonly baseUrl = 'http://localhost:8888/api/issues';
  private readonly issueChangesSubject = new Subject<void>();
  readonly issueChanges$ = this.issueChangesSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  // Fetches every issue associated with the provided project identifier.
  getIssuesByProject(projectId: string | number): Observable<Issue[]> {
    return this.http
      .get<RawIssue[]>(`${this.baseUrl}/project/${projectId}`)
      .pipe(map(issues => issues.map(issue => this.toIssue(issue))));
  }

  // Fetches every issue in the workspace.
  getAllIssues(): Observable<Issue[]> {
    return this.http
      .get<RawIssue[]>(this.baseUrl)
      .pipe(map(issues => issues.map(issue => this.toIssue(issue))));
  }

  // Retrieves all issues reported by the supplied owner.
  getIssuesByOwner(ownerId: string | number): Observable<Issue[]> {
    return this.http
      .get<RawIssue[]>(`${this.baseUrl}/owner/${ownerId}`)
      .pipe(map(issues => issues.map(issue => this.toIssue(issue))));
  }

  // Retrieves every issue assigned to the specified contributor.
  getIssuesByAssignee(assigneeId: string | number): Observable<Issue[]> {
    return this.http
      .get<RawIssue[]>(`${this.baseUrl}/assignee/${assigneeId}`)
      .pipe(map(issues => issues.map(issue => this.toIssue(issue))));
  }

  // Fetches a single issue by its unique identifier.
  getIssueById(issueId: string | number): Observable<Issue> {
    return this.http
      .get<RawIssue>(`${this.baseUrl}/${issueId}`)
      .pipe(map(issue => this.toIssue(issue)));
  }

  // Creates a new issue with the provided payload.
  createIssue(payload: CreateIssueRequest): Observable<Issue> {
    const apiPayload: Record<string, unknown> = {
      summary: payload.summary,
      description: payload.description,
      project: payload.project,
      createdBy: payload.createdBy,
      assignee: payload.assignee,
      priority: payload.priority,
      type: payload.type,
      sprint: payload.sprint,
      storyPoint: payload.storyPoint,
      tags: payload.tags,
      status: payload.status
    };

    Object.keys(apiPayload).forEach(key => {
      if (apiPayload[key] === undefined || apiPayload[key] === null || apiPayload[key] === '') {
        delete apiPayload[key];
      }
    });

    return this.http
      .post<RawIssue>(this.baseUrl, apiPayload)
      .pipe(
        map(issue => this.toIssue(issue)),
        tap(() => this.announceIssueChange())
      );
  }

  // Updates an existing issue.
  updateIssue(issueId: string | number, payload: UpdateIssueRequest): Observable<Issue> {
    const apiPayload = this.buildUpdatePayload(payload);
    return this.http
      .patch<RawIssue>(`${this.baseUrl}/${issueId}`, apiPayload)
      .pipe(
        map(issue => this.toIssue(issue)),
        tap(() => this.announceIssueChange())
      );
  }

  // Replaces an issue using the backend's PUT contract.
  replaceIssue(issueId: string | number, payload: UpdateIssueRequest): Observable<Issue> {
    const apiPayload = this.buildUpdatePayload(payload);
    return this.http
      .put<RawIssue>(`${this.baseUrl}/${issueId}`, apiPayload)
      .pipe(
        map(issue => this.toIssue(issue)),
        tap(() => this.announceIssueChange())
      );
  }

  /**
   * Updates an issue by sending the FULL issue object to the PUT endpoint.
   * This is required when the backend expects all fields in the request body.
   * @param issueId - The unique identifier of the issue to update.
   * @param fullIssue - The complete Issue object with all fields populated.
   * @param overrides - Optional fields to override in the payload (e.g., new status).
   */
  replaceIssueWithFullPayload(
    issueId: string | number,
    fullIssue: Issue,
    overrides: Partial<UpdateIssueRequest> = {}
  ): Observable<Issue> {
    const apiPayload = this.buildFullIssuePayload(fullIssue, overrides);
    return this.http
      .put<RawIssue>(`${this.baseUrl}/${issueId}`, apiPayload)
      .pipe(
        map(issue => this.toIssue(issue)),
        tap(() => this.announceIssueChange())
      );
  }

  /**
   * Constructs a complete API payload from an Issue model for PUT requests.
   * Ensures all required fields are included to prevent 400 errors.
   */
  private buildFullIssuePayload(
    issue: Issue,
    overrides: Partial<UpdateIssueRequest> = {}
  ): Record<string, unknown> {
    // Extract project ID - handle both number and object forms
    const projectId =
      typeof issue.project === 'object' && issue.project !== null
        ? issue.project.id
        : issue.project ?? Number(issue.projectId);

    // Build complete payload with all required fields
    const payload: Record<string, unknown> = {
      summary: issue.title,
      description: issue.description,
      project: projectId,
      createdBy: issue.createdBy ?? Number(issue.reporterId),
      assignee: issue.assigneeId ? Number(issue.assigneeId) : undefined,
      priority: overrides.priority ?? issue.priority,
      status: overrides.status ?? issue.status,
      type: overrides.type ?? issue.type,
      sprint: overrides.sprint ?? (issue.sprint ? String(issue.sprint) : undefined),
      storyPoint: overrides.storyPoint ?? issue.storyPoints,
      tags: overrides.tags ?? (issue.tags ? issue.tags.join(',') : undefined)
    };

    // Remove undefined values but keep empty strings and zeros
    Object.keys(payload).forEach(key => {
      if (payload[key] === undefined) {
        delete payload[key];
      }
    });

    return payload;
  }

  // Converts the backend issue payload into the shared Issue model.
  private toIssue(raw: RawIssue): Issue {
    const id = raw.id ?? raw.issueId ?? this.generateId('issue');
    const status = this.normalizeStatus(raw.status ?? raw.issueStatus);
    const priority = this.normalizePriority(raw.priority ?? raw.issuePriority);
    const type = this.normalizeType(raw.type ?? raw.issueType);
    const sprint = this.toOptionalNumber(raw.sprint);
    const storyPoints =
      this.toOptionalNumber(raw.storyPoints ?? raw.story_points ?? raw.storyPoint);
    const tags = this.parseTags(raw.tags ?? raw.tagList);

    return {
      id: String(id),
      title: raw.summary ?? raw.title ?? 'Untitled Issue',
      description: raw.description ?? '',
      projectId: String(raw.project ?? raw.projectId ?? raw.project_id ?? ''),
      projectName: raw.projectName,
      assigneeId: raw.assignee ? String(raw.assignee) : undefined,
      assigneeName: raw.assigneeName,
      reporterId: raw.createdBy ? String(raw.createdBy) : String(raw.reporterId ?? ''),
      reporterName: raw.reporterName,
      status,
      priority,
      type,
      sprint: sprint ?? undefined,
      storyPoints: storyPoints ?? undefined,
      tags,
      createdAt: this.toDate(raw.createdOn ?? raw.created_on),
      updatedAt: this.toDate(raw.lastUpdated ?? raw.updatedAt),
      dueDate: this.toOptionalDate(raw.dueDate ?? raw.due_date)
    };
  }

  private parseTags(value?: string | string[]): string[] | undefined {
    if (!value) {
      return undefined;
    }
    if (Array.isArray(value)) {
      return value.filter(Boolean).map(tag => tag.trim());
    }
    return value
      .split(/[,#]/)
      .map(tag => tag.trim())
      .filter(Boolean);
  }

  private normalizeStatus(value?: string): Issue['status'] {
    const normalized = (value ?? '').toString().toUpperCase();
    if (normalized.includes('COMPLETE')) {
      return 'COMPLETED';
    }
    if (normalized.includes('TEST')) {
      return 'TESTING';
    }
    if (normalized.includes('DEV') || normalized.includes('PROGRESS')) {
      return 'DEVELOPMENT';
    }
    return 'TO_DO';
  }

  private normalizePriority(value?: string): Issue['priority'] {
    const normalized = (value ?? '').toString().toUpperCase();
    if (normalized.includes('LOW')) {
      return 'LOW';
    }
    if (normalized.includes('HIGH')) {
      return 'HIGH';
    }
    return 'MEDIUM';
  }

  private normalizeType(value?: string): Issue['type'] {
    const normalized = (value ?? '').toString().toUpperCase();
    if (normalized.includes('BUG')) {
      return 'BUG';
    }
    if (normalized.includes('STORY')) {
      return 'STORY';
    }
    return 'TASK';
  }

  private buildUpdatePayload(payload: UpdateIssueRequest): Record<string, unknown> {
    const apiPayload: Record<string, unknown> = {
      summary: payload.summary,
      description: payload.description,
      project: payload.project,
      createdBy: payload.createdBy,
      assignee: payload.assignee,
      priority: payload.priority,
      status: payload.status,
      type: payload.type,
      sprint: payload.sprint,
      storyPoint: payload.storyPoint,
      tags: payload.tags
    };

    Object.keys(apiPayload).forEach(key => {
      if (apiPayload[key] === undefined || apiPayload[key] === null || apiPayload[key] === '') {
        delete apiPayload[key];
      }
    });

    return apiPayload;
  }

  private announceIssueChange(): void {
    this.issueChangesSubject.next();
  }

  private toDate(value?: string): Date {
    return value ? new Date(value) : new Date();
  }

  private toOptionalDate(value?: string): Date | undefined {
    if (!value) {
      return undefined;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }

  private toOptionalNumber(value?: number | string): number | undefined {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    const parsed = Number(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }

  private generateId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
