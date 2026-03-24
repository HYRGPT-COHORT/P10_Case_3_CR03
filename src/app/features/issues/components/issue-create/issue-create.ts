import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { ProjectService } from '../../../../core/services/project';
import { UserService } from '../../../../core/services/user';
import { ProjectStatusService } from '../../../../core/services/project-status';
import { CreateIssueRequest, Project, User } from '../../../../shared/models';
import { OwnerSidebarComponent } from '../../../../shared/components/owner-sidebar/owner-sidebar';
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
  IssueFormGroup,
  buildIssueForm
} from '../../shared/issue-form.factory';

@Component({
  selector: 'app-issue-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, OwnerSidebarComponent],
  templateUrl: './issue-create.html',
  styleUrl: './issue-create.css'
})
export class IssueCreate implements OnInit, OnDestroy {
  /** Collection of projects owned by the authenticated user. */
  projects: Project[] = [];
  /** Available assignees to route issues toward. */
  assignees: User[] = [];
  /** Snapshot of the authenticated user used as the reporter. */
  currentUser: User | null = null;
  /** Tracks whether data sets are being hydrated. */
  isLoadingProjects = true;
  isLoadingAssignees = true;
  /** Flags form submission state. */
  isSubmitting = false;
  /** Captures success and error messaging. */
  successMessage = '';
  errorMessage = '';
  fieldErrors: Partial<Record<'title' | 'projectId' | 'assigneeId' | 'sprint' | 'storyPoints' | 'tags', string>> = {};

  /** Reusable options shared with the template. */
  priorityOptions = ISSUE_PRIORITY_OPTIONS;
  statusOptions = ISSUE_STATUS_OPTIONS;
  typeOptions = ISSUE_TYPE_OPTIONS;
  /** Reactive form encapsulating the issue definition. */
  form: IssueFormGroup;

  /** Sidebar metrics for parity with reference design. */
  stats = {
    projectsCreated: 0,
    issuesCreated: 0
  };

  private destroy$ = new Subject<void>();

  constructor(
    private readonly fb: FormBuilder,
    private readonly issueService: IssueService,
    private readonly projectService: ProjectService,
    private readonly userService: UserService,
    private readonly authService: AuthService,
    private readonly projectStatusService: ProjectStatusService,
    private readonly router: Router
  ) {
    this.form = buildIssueForm(this.fb);
  }

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user?.role === 'project_owner') {
          this.loadProjects(user.id);
          this.loadOwnerStats(user.id);
        } else {
          this.isLoadingProjects = false;
        }
      });

    this.loadAssignees();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Submits the new issue to the backend after validation succeeds. */
  handleSubmit(): void {
    if (!this.currentUser) {
      this.errorMessage = 'Please sign in again to continue.';
      return;
    }

    this.clearFieldErrors();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const rawValue = this.form.getRawValue();
    const projectNumeric = this.toNumeric(rawValue.projectId);
    if (projectNumeric === null) {
      this.fieldErrors.projectId = 'Select a valid project before creating an issue.';
      return;
    }

    const reporterNumeric = this.toNumeric(this.currentUser.id);
    if (reporterNumeric === null) {
      this.errorMessage = 'Unable to determine your numeric user id. Please sign in again.';
      return;
    }

    const assigneeNumeric = this.toNumeric(rawValue.assigneeId);
    if (rawValue.assigneeId && assigneeNumeric === null) {
      this.fieldErrors.assigneeId = 'Assignee selection is invalid.';
      return;
    }

    const storyPointNumeric = this.toNumeric(rawValue.storyPoints);
    if (storyPointNumeric === null || storyPointNumeric <= 0) {
      this.fieldErrors.storyPoints = 'Story point must be a positive number.';
      return;
    }

    const payload: CreateIssueRequest = {
      summary: rawValue.title.trim(),
      description: rawValue.description.trim(),
      project: projectNumeric,
      createdBy: reporterNumeric,
      assignee: assigneeNumeric ?? undefined,
      priority: rawValue.priority,
      type: rawValue.type,
      sprint: rawValue.sprint ? String(rawValue.sprint).trim() : undefined,
      storyPoint: storyPointNumeric,
      tags: rawValue.tags?.trim() || undefined,
      status: rawValue.status
    };

    console.log('Issue create payload', payload);

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.issueService
      .createIssue(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.resetForm(rawValue.projectId);
          this.router.navigate(['/owner-dashboard']);
          this.loadOwnerStats(this.currentUser!.id);
          this.syncProjectStatus(projectNumeric);
        },
        error: error => {
          this.handleSubmissionError(error);
          this.isSubmitting = false;
        }
      });
  }

  handleReset(): void {
    const selectedProject = this.form.value.projectId || this.projects[0]?.id || '';
    this.resetForm(selectedProject);
    this.errorMessage = '';
    this.clearFieldErrors();
  }

  handleLogout(): void {
    this.authService.logout();
  }

  /** True when the form has no project selections available. */
  get isProjectSelectionDisabled(): boolean {
    return !this.projects.length || this.isLoadingProjects;
  }

  private loadProjects(ownerId: string): void {
    this.isLoadingProjects = true;
    this.projectService
      .getProjectsByOwner(ownerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: projects => {
          this.projects = projects;
          this.stats.projectsCreated = projects.length;
          this.isLoadingProjects = false;
          if (!this.form.value.projectId && projects.length) {
            this.form.patchValue({ projectId: projects[0].id });
          }
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load projects.';
          this.isLoadingProjects = false;
        }
      });
  }

  private loadAssignees(): void {
    this.isLoadingAssignees = true;
    this.userService
      .getAllUsers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: users => {
          this.assignees = users.filter(user => user.role === 'assignee');
          this.isLoadingAssignees = false;
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load team members.';
          this.isLoadingAssignees = false;
        }
      });
  }

  private loadOwnerStats(ownerId: string): void {
    this.issueService
      .getIssuesByOwner(ownerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe(issues => {
        this.stats.issuesCreated = issues.length;
      });
  }

  private resetForm(projectId?: string): void {
    this.form.reset({
      projectId: projectId ?? '',
      type: this.typeOptions[0].value,
      priority: 'MEDIUM',
      status: this.statusOptions[0].value,
      assigneeId: '',
      title: '',
      description: '',
      sprint: '',
      storyPoints: '',
      tags: ''
    });
  }

  private handleSubmissionError(error: any): void {
    const message = error?.error?.message || error?.message;
    this.clearFieldErrors();
    if (!message) {
      this.errorMessage = 'Unable to create the issue. Please try again.';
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
