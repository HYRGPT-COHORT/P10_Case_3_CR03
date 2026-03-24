import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { Subject, filter, map, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { UserService } from '../../../../core/services/user';
import { Issue, User } from '../../../../shared/models';
import { ISSUE_PRIORITY_OPTIONS, ISSUE_STATUS_OPTIONS } from '../../shared/issue-form.factory';
import { ProjectStatusService } from '../../../../core/services/project-status';

@Component({
  selector: 'app-issue-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './issue-detail.html',
  styleUrl: './issue-detail.css'
})
export class IssueDetail implements OnInit, OnDestroy {
  /** Hydrated issue or null if loading failed. */
  issue: Issue | null = null;
  /** Loading + mutation flags. */
  isLoading = true;
  isUpdatingStatus = false;
  errorMessage = '';
  /** Current logged-in user for permission checks. */
  currentUser: User | null = null;

  /** Share enums with the template. */
  statusOptions = ISSUE_STATUS_OPTIONS;
  priorityOptions = ISSUE_PRIORITY_OPTIONS;

  private destroy$ = new Subject<void>();
  private usersById = new Map<number, User>();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly issueService: IssueService,
    private readonly userService: UserService,
    private readonly projectStatusService: ProjectStatusService
  ) {}

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    this.observeIssueRoute();
    this.loadUserDirectory();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private observeIssueRoute(): void {
    this.route.paramMap
      .pipe(
        map(params => params.get('issueId') ?? params.get('id')),
        filter((id): id is string => !!id),
        switchMap(id => {
          this.isLoading = true;
          this.errorMessage = '';
          return this.issueService.getIssueById(id);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: issue => {
          this.issue = this.decorateIssue(issue);
          this.isLoading = false;
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load the requested issue.';
          this.isLoading = false;
        }
      });
  }

  private loadUserDirectory(): void {
    this.userService
      .getAllUsers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: users => {
          this.indexUsers(users);
          if (this.issue) {
            this.issue = this.decorateIssue(this.issue);
          }
        },
        error: () => {
          // Leave fallback labels in place when directory lookup fails.
        }
      });
  }

  /** Updates the issue status in place. */
  handleStatusChange(targetStatus: Issue['status']): void {
    if (!this.issue || this.isUpdatingStatus || targetStatus === this.issue.status) {
      return;
    }

    this.isUpdatingStatus = true;
    this.issueService
      .updateIssue(this.issue.id, { status: targetStatus })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: updated => {
          this.issue = this.decorateIssue(updated);
          this.isUpdatingStatus = false;
          this.syncProjectStatus(updated.projectId);
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Failed to update status. Please retry.';
          this.isUpdatingStatus = false;
        }
      });
  }

  /** Maps issue statuses to badge colors. */
  statusClass(status: Issue['status']): string {
    switch (status) {
      case 'DEVELOPMENT':
        return 'status in-progress';
      case 'TESTING':
        return 'status resolved';
      case 'COMPLETED':
        return 'status closed';
      default:
        return 'status open';
    }
  }

  /** Maps priorities to gradient tags. */
  priorityClass(priority: Issue['priority']): string {
    switch (priority) {
      case 'LOW':
        return 'priority low';
      case 'HIGH':
        return 'priority high';
      default:
        return 'priority medium';
    }
  }

  formatStatus(status: Issue['status']): string {
    return this.formatEnumForDisplay(status);
  }

  formatPriority(priority: Issue['priority']): string {
    return this.formatEnumForDisplay(priority);
  }

  private formatEnumForDisplay(value: string): string {
    return value
      .toLowerCase()
      .split('_')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  goToProject(): void {
    this.router.navigate(['/owner-dashboard']);
  }

  goToIssues(): void {
    this.router.navigate(['/issues']);
  }

  /** Checks if current user can edit this issue (only creator can edit). */
  get canEdit(): boolean {
    if (!this.issue || !this.currentUser) {
      return false;
    }
    const creatorId = this.issue.createdBy ?? this.issue.reporterId;
    return String(creatorId) === String(this.currentUser.id);
  }

  private decorateIssue(issue: Issue): Issue {
    return {
      ...issue,
      reporterName: this.lookupUserName(issue.reporterId, 'N/A'),
      assigneeName: issue.assigneeId
        ? this.lookupUserName(issue.assigneeId, 'Unassigned')
        : 'Unassigned'
    };
  }

  private lookupUserName(id?: string, fallback = ''): string {
    if (!id) {
      return fallback;
    }
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      return fallback;
    }
    return this.usersById.get(numericId)?.name ?? fallback;
  }

  private indexUsers(users: User[]): void {
    this.usersById.clear();
    users.forEach(user => {
      const numericId = Number(user.id);
      if (Number.isFinite(numericId)) {
        this.usersById.set(numericId, user);
      }
    });
  }

  private syncProjectStatus(projectId: string): void {
    const numericId = Number(projectId);
    if (!Number.isFinite(numericId)) {
      return;
    }

    this.projectStatusService
      .syncProjectStatus(numericId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        error: error => console.warn('Failed to sync project status', error)
      });
  }
}
