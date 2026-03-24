import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, filter, map, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { ProjectService } from '../../../../core/services/project';
import { ProjectStatusService } from '../../../../core/services/project-status';
import { UserService } from '../../../../core/services/user';
import { Issue, Project, UpdateIssueRequest, User } from '../../../../shared/models';
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
  IssueFormGroup,
  buildIssueForm
} from '../../shared/issue-form.factory';

@Component({
  selector: 'app-issue-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './issue-edit.html',
  styleUrl: './issue-edit.css'
})
export class IssueEdit implements OnInit, OnDestroy {
  /** Underlying issue being edited. */
  issue: Issue | null = null;
  /** Available dropdown data. */
  projects: Project[] = [];
  assignees: User[] = [];
  /** Reactive form leveraging the shared builder. */
  form: IssueFormGroup;

  isLoading = true;
  isSaving = false;
  errorMessage = '';
  successMessage = '';
  fieldErrors: Partial<Record<'projectId' | 'assigneeId' | 'sprint' | 'storyPoints' | 'tags', string>> = {};

  priorityOptions = ISSUE_PRIORITY_OPTIONS;
  statusOptions = ISSUE_STATUS_OPTIONS;
  typeOptions = ISSUE_TYPE_OPTIONS;

  private destroy$ = new Subject<void>();
  private issueId: string | null = null;
  private currentUser: User | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly issueService: IssueService,
    private readonly projectService: ProjectService,
    private readonly projectStatusService: ProjectStatusService,
    private readonly userService: UserService,
    private readonly authService: AuthService
  ) {
    this.form = buildIssueForm(this.fb, true);
  }

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (this.currentUser?.role === 'project_owner') {
      this.loadProjects(this.currentUser.id);
    }
    this.loadAssignees();

    this.route.paramMap
      .pipe(
        takeUntil(this.destroy$),
        map(params => params.get('issueId') ?? params.get('id')),
        filter((id): id is string => !!id),
        switchMap(id => {
          this.issueId = id;
          this.isLoading = true;
          return this.issueService.getIssueById(id);
        })
      )
      .subscribe({
        next: issue => {
          this.issue = issue;
          this.isLoading = false;
          this.patchForm(issue);
          this.ensureProjectInList(issue);
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load the issue for editing.';
          this.isLoading = false;
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Sends the updated payload to the API. */
  handleSave(): void {
    if (!this.issueId) {
      this.errorMessage = 'Missing issue identifier.';
      return;
    }

    if (!this.currentUser) {
      this.errorMessage = 'Please sign in again to continue.';
      return;
    }

    this.clearFieldErrors();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const projectNumeric = this.toNumeric(raw.projectId);
    if (projectNumeric === null) {
      this.fieldErrors.projectId = 'Select a valid project before saving.';
      return;
    }

    const reporterNumeric = this.toNumeric(this.currentUser.id);
    if (reporterNumeric === null) {
      this.errorMessage = 'Your account is missing a valid numeric identifier.';
      return;
    }

    const assigneeNumeric = this.toNumeric(raw.assigneeId);
    if (raw.assigneeId && assigneeNumeric === null) {
      this.fieldErrors.assigneeId = 'Assignee selection is invalid.';
      return;
    }

    const storyPointNumeric = this.toNumeric(raw.storyPoints);
    if (storyPointNumeric === null || storyPointNumeric <= 0) {
      this.fieldErrors.storyPoints = 'Story point must be a positive number.';
      return;
    }

    const sprintValue = raw.sprint ? String(raw.sprint).trim() : undefined;

    const payload: UpdateIssueRequest = {
      summary: raw.title.trim(),
      description: raw.description.trim(),
      project: projectNumeric,
      createdBy: reporterNumeric,
      assignee: assigneeNumeric ?? undefined,
      priority: raw.priority,
      status: raw.status,
      type: raw.type,
      sprint: sprintValue,
      storyPoint: storyPointNumeric,
      tags: raw.tags?.trim() || undefined
    };

    console.log('Issue update payload', payload);

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.issueService
      .replaceIssue(this.issueId, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: updated => {
          this.isSaving = false;
          this.successMessage = 'Issue updated successfully.';
          this.issue = updated;
          this.router.navigate(['/issues', updated.id]);
          this.syncProjectStatus(projectNumeric);
        },
        error: error => {
          this.handleSubmissionError(error);
          this.isSaving = false;
        }
      });
  }

  private loadProjects(ownerId: string): void {
    this.projectService
      .getProjectsByOwner(ownerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: projects => {
          this.projects = projects;
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load projects.';
        }
      });
  }

  private loadAssignees(): void {
    this.userService
      .getAllUsers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: users => {
          this.assignees = users.filter(user => user.role === 'assignee');
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load team members.';
        }
      });
  }

  private patchForm(issue: Issue): void {
    this.form.patchValue({
      title: issue.title,
      description: issue.description,
      projectId: issue.projectId,
      assigneeId: issue.assigneeId ?? '',
      priority: issue.priority,
      status: issue.status,
      type: issue.type,
      sprint: issue.sprint ? String(issue.sprint) : '',
      storyPoints: issue.storyPoints ? String(issue.storyPoints) : '',
      tags: this.formatTags(issue.tags)
    });
  }

  private ensureProjectInList(issue: Issue): void {
    const exists = this.projects.some(project => project.id === issue.projectId);
    if (!exists) {
      this.projects = [
        ...this.projects,
        {
          id: issue.projectId,
          name: issue.projectName ?? 'Linked project',
          ownerId: this.currentUser?.id ?? issue.reporterId
        }
      ];
    }
  }

  private formatTags(tags?: string[]): string {
    return tags?.length ? tags.join(', ') : '';
  }

  private handleSubmissionError(error: any): void {
    const message = error?.error?.message || error?.message;
    this.clearFieldErrors();
    if (!message) {
      this.errorMessage = 'Failed to update the issue.';
      return;
    }
    const normalized = message.toLowerCase();
    if (normalized.includes('project')) {
      this.fieldErrors.projectId = message;
      return;
    }
    if (normalized.includes('assignee')) {
      this.fieldErrors.assigneeId = message;
      return;
    }
    if (normalized.includes('story')) {
      this.fieldErrors.storyPoints = message;
      return;
    }
    if (normalized.includes('sprint')) {
      this.fieldErrors.sprint = message;
      return;
    }
    if (normalized.includes('tag')) {
      this.fieldErrors.tags = message;
      return;
    }
    this.errorMessage = message;
  }

  private clearFieldErrors(): void {
    this.fieldErrors = {};
  }

  private toNumeric(value?: string | null): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  }

  private syncProjectStatus(projectId: number): void {
    this.projectStatusService
      .syncProjectStatus(projectId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        error: error => console.warn('Failed to sync project status', error)
      });
  }
}
