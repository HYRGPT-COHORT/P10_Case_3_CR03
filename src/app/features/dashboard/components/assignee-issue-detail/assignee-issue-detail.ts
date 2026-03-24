import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, filter, map, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { Issue, IssueStatus, User } from '../../../../shared/models';
import { AssigneeSidebarComponent } from '../../../../shared/components/assignee-sidebar/assignee-sidebar';

type StatusCode = 1 | 2 | 3 | 4;

const STATUS_BY_CODE: Record<StatusCode, IssueStatus> = {
  1: 'TO_DO',
  2: 'DEVELOPMENT',
  3: 'TESTING',
  4: 'COMPLETED'
};

const CODE_BY_STATUS: Record<IssueStatus, StatusCode> = {
  TO_DO: 1,
  DEVELOPMENT: 2,
  TESTING: 3,
  COMPLETED: 4
};

@Component({
  selector: 'app-assignee-issue-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, AssigneeSidebarComponent],
  templateUrl: './assignee-issue-detail.html',
  styleUrl: './assignee-issue-detail.css'
})
export class AssigneeIssueDetail implements OnInit, OnDestroy {
  /** Logged-in assignee used for sidebar context and access checks. */
  currentUser: User | null = null;
  /** Issue being displayed inside the details workspace. */
  issue: Issue | null = null;
  /** Indicates when the screen is awaiting API responses. */
  isLoading = true;
  /** Indicates when the PUT request is in-flight. */
  isSaving = false;
  /** Inline success copy rendered after the update completes. */
  successMessage = '';
  /** Inline error copy rendered when API calls fail. */
  errorMessage = '';
  /** Total number of issues assigned to the current user for sidebar metrics. */
  assignedIssueCount = 0;
  /** Currently selected status code from the dropdown. */
  selectedStatusCode: StatusCode = 1;
  /** Dropdown configuration aligning numeric codes with display labels. */
  readonly statusOptions: Array<{ code: StatusCode; label: string }> = [
    { code: 1, label: 'To Do' },
    { code: 2, label: 'Development' },
    { code: 3, label: 'Testing' },
    { code: 4, label: 'Completed' }
  ];
  /** Stores the original status code so we only enable save after changes. */
  private initialStatusCode: StatusCode = 1;
  /** Subject used to dispose every observable subscription on destroy. */
  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly issueService: IssueService,
    private readonly authService: AuthService
  ) {}

  /** Kicks off the data load by hydrating the user and subscribing to route params. */
  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.authService.logout();
      return;
    }
    this.loadAssignmentCount(this.currentUser.id);
    this.observeIssueRoute();
  }

  /** Releases all subscriptions to avoid memory leaks. */
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Friendly representation of the issue tags for the template. */
  get tagList(): string[] {
    return this.issue?.tags ?? [];
  }

  /** True when the Save Updates button should remain disabled. */
  get isSaveDisabled(): boolean {
    return !this.issue || this.isSaving || this.selectedStatusCode === this.initialStatusCode;
  }

  /** Converts enum-like strings into title case for display purposes. */
  formatLabel(value: string | undefined): string {
    if (!value) {
      return 'N/A';
    }
    return value
      .toLowerCase()
      .split('_')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  /** Handles dropdown value changes and clears stale success banners. */
  handleStatusSelect(value: string | number): void {
    this.selectedStatusCode = Number(value) as StatusCode;
    this.successMessage = '';
  }

  /** Delegates logout handling to the shared auth service. */
  handleLogout(): void {
    this.authService.logout();
  }

  /** Navigates back to the dashboard shell when the breadcrumb is activated. */
  goBack(): void {
    this.router.navigate(['/assignee-dashboard']);
  }

  /** Executes the PUT request to update the issue status with the full issue object. */
  saveStatus(): void {
    if (!this.issue || this.isSaveDisabled) {
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    const nextStatus = STATUS_BY_CODE[this.selectedStatusCode];

    // Use the new method that sends the FULL issue object to prevent 400 errors
    this.issueService
      .replaceIssueWithFullPayload(this.issue.id, this.issue, { status: nextStatus })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: updated => {
          this.issue = updated;
          this.initialStatusCode = this.selectedStatusCode;
          this.isSaving = false;
          this.successMessage = 'Status updated successfully.';
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to update the status right now.';
          this.isSaving = false;
        }
      });
  }

  /** Listens to the /assignee/issues/:id route param to hydrate the issue record. */
  private observeIssueRoute(): void {
    this.route.paramMap
      .pipe(
        map(params => params.get('id')),
        filter((id): id is string => !!id),
        switchMap(id => {
          this.isLoading = true;
          this.errorMessage = '';
          this.successMessage = '';
          return this.issueService.getIssueById(id);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: issue => {
          this.isLoading = false;
          if (
            this.currentUser &&
            String(issue.assigneeId ?? '') !== String(this.currentUser.id)
          ) {
            this.errorMessage = 'This issue is not assigned to you.';
            this.issue = null;
            return;
          }
          this.issue = issue;
          this.selectedStatusCode = CODE_BY_STATUS[issue.status];
          this.initialStatusCode = this.selectedStatusCode;
        },
        error: error => {
          this.isLoading = false;
          this.errorMessage = error.error?.message || 'Unable to load the requested issue.';
        }
      });
  }

  /** Loads the assignment count to keep the sidebar metrics in sync with the dashboard. */
  private loadAssignmentCount(userId: string): void {
    this.issueService
      .getIssuesByAssignee(userId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: issues => {
          this.assignedIssueCount = issues.length;
        },
        error: () => {
          this.assignedIssueCount = 0;
        }
      });
  }
}
