import { Injectable } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { IssueService } from './issue';
import { ProjectService } from './project';
import { Project } from '../../shared/models';
import { deriveProjectStatusFromIssues } from '../../shared/utils/project-status.util';

@Injectable({ providedIn: 'root' })
export class ProjectStatusService {
  constructor(
    private readonly issueService: IssueService,
    private readonly projectService: ProjectService
  ) {}

  /**
   * Recomputes a project's status from its issues and persists the result.
   */
  syncProjectStatus(projectId: string | number): Observable<Project['status']> {
    return this.issueService.getIssuesByProject(projectId).pipe(
      map(issues => deriveProjectStatusFromIssues(issues)),
      switchMap(status =>
        this.projectService.updateProjectStatus(projectId, status).pipe(map(() => status))
      )
    );
  }
}
