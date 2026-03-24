import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, forkJoin, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { UserService } from '../../../../core/services/user';
import { Issue, IssueStatus, User } from '../../../../shared/models';
import { AssigneeSidebarComponent } from '../../../../shared/components/assignee-sidebar/assignee-sidebar';
import { AssigneeIssueCardComponent } from '../../../../shared/components/assignee-issue-card/assignee-issue-card';

type IssueLane = IssueStatus;

interface LaneDefinition {
  key: IssueLane;
  label: string;
  accentClass: string;
}

@Component({
  selector: 'app-assignee-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AssigneeSidebarComponent, AssigneeIssueCardComponent],
  templateUrl: './assignee-dashboard.html',
  styleUrl: './assignee-dashboard.css'
})
export class AssigneeDashboard implements OnInit, OnDestroy {
  /** Search box bound to the header that powers regex filtering. */
  readonly searchControl = new FormControl<string>('', { nonNullable: true });
  /** Board column metadata controlling order and accent colors. */
  readonly lanes: LaneDefinition[] = [
    { key: 'TO_DO', label: 'To Do', accentClass: 'accent-todo' },
    { key: 'DEVELOPMENT', label: 'Development', accentClass: 'accent-development' },
    { key: 'TESTING', label: 'Testing', accentClass: 'accent-testing' },
    { key: 'COMPLETED', label: 'Completed', accentClass: 'accent-completed' }
  ];

  /** Logged-in assignee profile shown in the sidebar. */
  currentUser: User | null = null;
  /** Complete list of issues returned by the backend. */
  issues: Issue[] = [];
  /** Issues that match the current search term. */
  filteredIssues: Issue[] = [];
  /** Issues grouped by their status for the kanban view. */
  groupedIssues: Record<IssueLane, Issue[]> = this.createEmptyLaneState();
  /** Flag toggled while the API request resolves. */
  isLoading = true;
  /** Inline error messaging surfaced near the board. */
  errorMessage = '';
  /** readable empty state copy shown when nothing is assigned. */
  readonly emptyMessage = 'No issues assigned to you';
  /** Directory of users for resolving assignee names. */
  private userDirectory = new Map<number, User>();
  /** Notifier used to tear down subscriptions on destroy. */
  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly issueService: IssueService,
    private readonly authService: AuthService,
    private readonly userService: UserService,
    private readonly router: Router
  ) {}

  /** Boots the dashboard by hydrating the user, wiring search, and fetching issues. */
  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    if (!this.currentUser) {
      this.authService.logout();
      return;
    }

    this.observeSearchTerm();
    this.fetchIssues();
  }

  /** Releases all observable subscriptions when the view is destroyed. */
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Derived metric fed into the sidebar summary widget. */
  get assignedIssueCount(): number {
    return this.issues.length;
  }

  /** Handles logout actions triggered from the sidebar button. */
  handleLogout(): void {
    this.authService.logout();
  }

  /** Navigates to the assignee issue details screen. */
  openIssue(issueId: string): void {
    this.router.navigate(['/assignee/issues', issueId]);
  }

  /** trackBy helper for the board ngFor loops to keep DOM stable. */
  trackByIssue(_: number, issue: Issue): string {
    return issue.id;
  }

  /** Subscribes to the search control so regex filtering feels instantaneous. */
  private observeSearchTerm(): void {
    this.searchControl.valueChanges
      .pipe(debounceTime(200), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());
  }

  /** Retrieves the issues assigned to the logged-in user along with user data for name resolution. */
  private fetchIssues(): void {
    if (!this.currentUser) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    // Fetch both issues and users in parallel to resolve assignee names
    forkJoin({
      issues: this.issueService.getIssuesByAssignee(this.currentUser.id),
      users: this.userService.getAllUsers()
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ issues, users }) => {
          // Build user directory for name lookups
          this.userDirectory.clear();
          users.forEach(user => {
            const numericId = Number(user.id);
            if (Number.isFinite(numericId)) {
              this.userDirectory.set(numericId, user);
            }
          });

          // Enrich current user's profileImage from directory if missing
          this.enrichCurrentUserProfile();

          // Decorate issues with resolved assignee names
          this.issues = issues
            .map(issue => this.decorateIssueWithNames(issue))
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

          this.isLoading = false;
          this.applyFilters();
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load your assignments.';
          this.isLoading = false;
          this.issues = [];
          this.filteredIssues = [];
          this.groupedIssues = this.createEmptyLaneState();
        }
      });
  }

  /** Resolves user names from the directory and decorates the issue object. */
  private decorateIssueWithNames(issue: Issue): Issue {
    const assigneeUser = issue.assigneeId
      ? this.userDirectory.get(Number(issue.assigneeId))
      : null;
    const reporterUser = issue.reporterId
      ? this.userDirectory.get(Number(issue.reporterId))
      : null;

    return {
      ...issue,
      assigneeName: assigneeUser?.name || issue.assigneeName || this.currentUser?.name || 'Assignee',
      reporterName: reporterUser?.name || issue.reporterName || 'Reporter'
    };
  }

  /** Applies regex-based filtering to the locally cached issues. */
  private applyFilters(): void {
    const term = this.searchControl.value.trim();
    const regex = this.buildRegex(term);
    const lowered = term.toLowerCase();

    if (!term) {
      this.filteredIssues = [...this.issues];
    } else if (regex) {
      this.filteredIssues = this.issues.filter(
        issue => regex.test(issue.title) || regex.test(issue.description)
      );
    } else {
      this.filteredIssues = this.issues.filter(issue => {
        return (
          issue.title.toLowerCase().includes(lowered) ||
          issue.description.toLowerCase().includes(lowered)
        );
      });
    }

    this.groupedIssues = this.groupIssues(this.filteredIssues);
  }

  /** Builds a safe regular expression from user input, falling back on substring matching. */
  private buildRegex(term: string): RegExp | null {
    if (!term.trim()) {
      return null;
    }
    try {
      return new RegExp(term, 'i');
    } catch {
      return null;
    }
  }

  /** Coerces the filtered issues into the grouped structure expected by the template. */
  private groupIssues(source: Issue[]): Record<IssueLane, Issue[]> {
    const grouped = this.createEmptyLaneState();
    source.forEach(issue => {
      grouped[issue.status].push(issue);
    });
    return grouped;
  }

  /** Produces an empty grouping object so we never mutate shared references. */
  private createEmptyLaneState(): Record<IssueLane, Issue[]> {
    return {
      TO_DO: [],
      DEVELOPMENT: [],
      TESTING: [],
      COMPLETED: []
    };
  }

  /**
   * Back-fills the current user's profileImage from the user directory
   * when the login response didn't include it under the expected field.
   */
  private enrichCurrentUserProfile(): void {
    if (!this.currentUser || this.currentUser.profileImage) {
      return;
    }
    const numericId = Number(this.currentUser.id);
    if (!Number.isFinite(numericId)) {
      return;
    }
    const directoryUser = this.userDirectory.get(numericId);
    if (directoryUser?.profileImage) {
      this.currentUser = { ...this.currentUser, profileImage: directoryUser.profileImage };
      this.authService.updateCurrentUser(this.currentUser);
    }
  }
}
