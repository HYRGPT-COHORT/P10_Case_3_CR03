import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { CreateProjectRequest, Project } from '../../shared/models';
interface RawProject {
  id?: number | string;
  projectId?: number | string;
  project_id?: number | string;
  projectName?: string;
  project_name?: string;
  name?: string;
  description?: string;
  projectOwner?: number | string;
  project_owner?: number | string;
  ownerId?: number | string;
  ownerName?: string;
  projectOwnerName?: string;
  startDate?: string;
  start_date?: string;
  endDate?: string;
  end_date?: string;
  createdAt?: string;
  updatedAt?: string;
  status?: string;
  issueCount?: number;
}
@Injectable({
  providedIn: 'root'
})
export class ProjectService {
  // Base API URL proxied through the gateway.
  private readonly baseUrl = 'http://localhost:8888/api/projects';

  constructor(private readonly http: HttpClient) {}

  // Retrieves all projects owned by the specified user.
  getProjectsByOwner(ownerId: string | number): Observable<Project[]> {
    return this.http
      .get<RawProject[]>(`${this.baseUrl}/owner/${ownerId}`)
      .pipe(map(projects => projects.map(project => this.toProject(project))));
  }

  // Persists a new project definition.
  createProject(payload: CreateProjectRequest): Observable<Project> {
    const apiPayload = {
      projectName: payload.projectName,
      projectOwner: payload.projectOwner,
      startDate: payload.startDate,
      endDate: payload.endDate
    };

    return this.http
      .post<RawProject>(this.baseUrl, apiPayload)
      .pipe(map(project => this.toProject(project)));
  }

  // Updates status metadata for a project.
  updateProjectStatus(projectId: string | number, status: Project['status']): Observable<Project> {
    return this.http
      .patch<RawProject>(`${this.baseUrl}/${projectId}`, { status })
      .pipe(map(project => this.toProject(project)));
  }

  // Deletes a project and all its associated issues (cascade handled by backend).
  deleteProject(projectId: string | number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${projectId}`);
  }

  // Normalizes backend project payloads into the shared Project model.
  private toProject(raw: RawProject): Project {
    const id = raw.id ?? raw.projectId ?? raw.project_id ?? this.generateId('project');
    const ownerId = raw.projectOwner ?? raw.project_owner ?? raw.ownerId ?? '';
    const ownerName = raw.ownerName ?? raw.projectOwnerName ?? '';

    return {
      id: String(id),
      name: raw.projectName ?? raw.project_name ?? raw.name ?? 'Untitled Project',
      description: raw.description,
      ownerId: String(ownerId),
      ownerName,
      startDate: this.toDate(raw.startDate ?? raw.start_date),
      endDate: this.toDate(raw.endDate ?? raw.end_date),
      createdAt: this.toDate(raw.createdAt),
      updatedAt: this.toDate(raw.updatedAt),
      issueCount: raw.issueCount,
      status: this.toStatus(raw.status)
    };
  }

  // Converts ISO/string dates to Date objects when available.
  private toDate(value?: string): Date | undefined {
    if (!value) {
      return undefined;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }

  // Ensures the status aligns with the shared model.
  private toStatus(value?: string): Project['status'] {
    if (!value) {
      return undefined;
    }
    const normalized = value.toLowerCase();
    if (normalized.includes('archive')) {
      return 'archived';
    }
    if (normalized.includes('complete')) {
      return 'completed';
    }
    return 'active';
  }
  // Formats a JS Date for the backend (yyyy-MM-dd).
  private formatDate(value: Date): string {
    const date = new Date(value);
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private generateId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
