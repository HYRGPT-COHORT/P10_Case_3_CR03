import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { ProjectService } from '../../../../core/services/project';
import { UserService } from '../../../../core/services/user';
import { User } from '../../../../shared/models';
import { Project } from '../../../../shared/models/project.model';
import { Issue } from '../../../../shared/models/issue.model';
import { OwnerSidebarComponent } from '../../../../shared/components/owner-sidebar/owner-sidebar';

type IssueLaneKey = 'TO_DO' | 'DEVELOPMENT' | 'TESTING' | 'COMPLETED';

interface IssueCard {
  id: string;
  summary: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  assigneeId?: string;
  assigneeName: string;
  assigneeInitials: string;
  assigneeProfileImage: string;
  reporterId?: string;
  reporterName: string;
  createdOn?: Date;
  lane: IssueLaneKey;
}

@Component({
  selector: 'app-project-owner-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, OwnerSidebarComponent],
  templateUrl: './project-owner-dashboard.html',
  styleUrl: './project-owner-dashboard.css'
})
export class ProjectOwnerDashboard implements OnInit, OnDestroy {
  // Search input that feeds the regex-based filter.
  readonly searchControl = new FormControl<string>('', { nonNullable: true });
  // Keeps the human-friendly labels and colors for each issue lane.
  readonly lanes: Record<IssueLaneKey, { label: string; accent: string }> = {
    TO_DO: { label: 'To Do', accent: 'accent-todo' },
    DEVELOPMENT: { label: 'Development', accent: 'accent-dev' },
    TESTING: { label: 'Testing', accent: 'accent-test' },
    COMPLETED: { label: 'Completed', accent: 'accent-complete' }
  };

  // Dashboard state
  currentUser: User | null = null; // Logged-in profile powering personalization.
  currentUserId: string | null = null; // Cached user ID for sidebar metrics.
  projects: Project[] = []; // Projects owned by the current user.
  selectedProjectId: string | null = null; // Currently focused project identifier.
  selectedProjectStatus: Project['status'] = 'active';
  private allIssues: Issue[] = [];
  filteredIssues: Issue[] = [];
  issueCards: IssueCard[] = []; // Card view derived from filtered issues.
  groupedIssues: Record<IssueLaneKey, IssueCard[]> = {
    TO_DO: [],
    DEVELOPMENT: [],
    TESTING: [],
    COMPLETED: []
  }; // Issues after filters are applied.
  assigneeFilter = 'all'; // Selected assignee filter option.
  priorityFilter = 'all'; // Selected priority filter option.
  assigneeOptions: string[] = []; // Unique assignee names for filter drop-down.
  isLoadingProjects = false; // Tracks project API calls.
  isLoadingIssues = false; // Tracks issue API calls.
  isDeletingProject = false; // Tracks project deletion.
  showDeleteConfirm = false; // Controls delete confirmation dialog.
  errorMessage = ''; // Displays backend/API failures inline.
  imageLoadErrors = new Set<string>(); // Tracks failed profile image loads.

  private readonly destroy$ = new Subject<void>(); // Ensures subscriptions are cleaned up.
  private userDirectory = new Map<number, User>();

  constructor(
    private readonly authService: AuthService,
    private readonly projectService: ProjectService,
    private readonly issueService: IssueService,
    private readonly userService: UserService,
    private readonly router: Router,
    private readonly cd: ChangeDetectorRef
  ) {}

  // Boots the dashboard by attaching listeners and fetching initial data.
  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    this.currentUserId = this.currentUser?.id ?? null;
    if (!this.currentUser) {
      this.router.navigate(['/auth/login']);
      return;
    }

    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());

    this.loadProjects();
    this.fetchAllIssues();
    this.loadUsers();
    this.monitorIssueChanges();
  }

  // Releases subscriptions when the component is destroyed.
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Invoked whenever a different project is chosen from the dropdown.
  onProjectChange(projectId: string): void {
    if (!projectId) {
      this.selectedProjectId = null;
      this.hydrateIssuesForProject();
      return;
    }

    this.selectedProjectId = projectId;
    this.hydrateIssuesForProject();
  }

  // Assigns the selected assignee filter and reapplies filtering logic.
  onAssigneeChange(value: string): void {
    this.assigneeFilter = value;
    this.applyFilters();
  }

  // Assigns the selected priority filter and reapplies filtering logic.
  onPriorityChange(value: string): void {
    this.priorityFilter = value;
    this.applyFilters();
  }

  // Determines whether any project data is available.
  get hasProjects(): boolean {
    return this.projects.length > 0;
  }

  // Derived metric for sidebar summary - counts issues created by the current user.
  get totalIssuesCreated(): number {
    if (!this.currentUserId) {
      return 0;
    }
    return this.allIssues.filter(issue => {
      const createdBy = issue.createdBy ?? (issue as any).created_by ?? issue.reporterId;
      return String(createdBy) === String(this.currentUserId);
    }).length;
  }

  // Derived metric for sidebar summary.
  get totalProjectsCreated(): number {
    return this.projects.length;
  }

  private loadUsers(): void {
    this.userService
      .getAllUsers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: users => {
          this.userDirectory.clear();
          users.forEach(user => {
            const numericId = Number(user.id);
            if (Number.isFinite(numericId)) {
              this.userDirectory.set(numericId, user);
            }
          });
          this.enrichCurrentUserProfile();
          this.refreshIssueDirectoryData();
        },
        error: error => {
          console.warn('Unable to hydrate user directory', error);
        }
      });
  }

  // Fetches projects for the logged-in owner.
  private loadProjects(): void {
    if (!this.currentUser) {
      return;
    }

    this.isLoadingProjects = true;
    this.errorMessage = '';

    this.projectService.getProjectsByOwner(this.currentUser.id).subscribe({
      next: (projects) => {
        this.projects = projects;
        // Do NOT auto-select first project - show all issues initially
        this.selectedProjectId = null;
        this.selectedProjectStatus = 'active';
        this.hydrateIssuesForProject();
      },
      error: (error) => {
        this.errorMessage = error.error?.message || 'Unable to load projects.';
        this.isLoadingProjects = false;
      },
      complete: () => {
        this.isLoadingProjects = false;
      }
    });
  }

  // Retrieves issues for the currently selected project.
  private fetchAllIssues(suppressLoader = false): void {
    if (!suppressLoader) {
      this.isLoadingIssues = true;
    }
    this.errorMessage = '';

    this.issueService
      .getAllIssues()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          // Ensure issues is always an array
          this.allIssues = Array.isArray(response) ? response : [response];
          console.log('All issues snapshot:', this.allIssues.length, this.allIssues);
          this.hydrateIssuesForProject();
          if (!suppressLoader) {
            this.isLoadingIssues = false;
          }
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to load issues.';
          if (!suppressLoader) {
            this.isLoadingIssues = false;
          }
        }
      });
  }

  // Normalizes the shared Issue model into a UI-friendly card representation.
  private toIssueCard(issue: Issue): IssueCard {
    const assigneeName = this.resolveUserName(issue.assigneeId, issue.assigneeName ?? 'Unassigned');
    const reporterName = this.resolveUserName(issue.reporterId, issue.reporterName ?? 'N/A');
    return {
      id: issue.id,
      summary: issue.title,
      description: issue.description,
      priority: issue.priority.toUpperCase() as IssueCard['priority'],
      assigneeId: issue.assigneeId,
      assigneeName,
      assigneeInitials: this.getInitials(assigneeName),
      assigneeProfileImage: this.resolveUserProfileImage(issue.assigneeId),
      reporterId: issue.reporterId,
      reporterName,
      createdOn: issue.createdAt,
      lane: this.mapStatus(issue.status)
    };
  }

  // Translates raw issue statuses into board lanes.
  private mapStatus(status: Issue['status']): IssueLaneKey {
    switch (status) {
      case 'COMPLETED':
        return 'COMPLETED';
      case 'TESTING':
        return 'TESTING';
      case 'DEVELOPMENT':
        return 'DEVELOPMENT';
      default:
        return 'TO_DO';
    }
  }

  // Applies search, assignee, and priority filters in-memory.
  private applyFilters(): void {
    let workingSet = [...this.issueCards];
    const searchTerm = this.searchControl.value.trim();

    if (searchTerm) {
      workingSet = this.filterBySearch(workingSet, searchTerm);
    }

    if (this.assigneeFilter !== 'all') {
      workingSet = workingSet.filter(issue => issue.assigneeName === this.assigneeFilter);
    }

    if (this.priorityFilter !== 'all') {
      workingSet = workingSet.filter(issue => issue.priority === this.priorityFilter.toUpperCase());
    }

    this.groupedIssues = {
      TO_DO: workingSet.filter(issue => issue.lane === 'TO_DO'),
      DEVELOPMENT: workingSet.filter(issue => issue.lane === 'DEVELOPMENT'),
      TESTING: workingSet.filter(issue => issue.lane === 'TESTING'),
      COMPLETED: workingSet.filter(issue => issue.lane === 'COMPLETED')
    };

    console.log('GROUPED - TO_DO:', this.groupedIssues.TO_DO.length);
    console.log('GROUPED - DEV:', this.groupedIssues.DEVELOPMENT.length);
    console.log('GROUPED - TEST:', this.groupedIssues.TESTING.length);
    console.log('GROUPED - DONE:', this.groupedIssues.COMPLETED.length);

    this.cd.detectChanges();
  }

  // Executes a regex-based search with graceful fallbacks when the pattern is invalid.
  private filterBySearch(issues: IssueCard[], term: string): IssueCard[] {
    try {
      const regex = new RegExp(term, 'i');
      return issues.filter(issue => regex.test(issue.summary) || regex.test(issue.description));
    } catch {
      const lowered = term.toLowerCase();
      return issues.filter(
        issue =>
          issue.summary.toLowerCase().includes(lowered) ||
          issue.description.toLowerCase().includes(lowered)
      );
    }
  }

  private refreshIssueDirectoryData(): void {
    if (!this.issueCards.length) {
      return;
    }

    this.issueCards = this.issueCards.map(issue => this.applyDirectoryNames(issue));
    this.assigneeOptions = Array.from(
      new Set(this.issueCards.map(issue => issue.assigneeName).filter(Boolean))
    ) as string[];
    this.applyFilters();
  }

  private applyDirectoryNames(issue: IssueCard): IssueCard {
    const assigneeName = this.resolveUserName(issue.assigneeId, issue.assigneeName);
    return {
      ...issue,
      assigneeName,
      assigneeInitials: this.getInitials(assigneeName),
      assigneeProfileImage: this.resolveUserProfileImage(issue.assigneeId),
      reporterName: this.resolveUserName(issue.reporterId, issue.reporterName)
    };
  }

  private resolveUserName(id?: string, fallback = 'N/A'): string {
    if (!id) {
      return fallback;
    }
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      return fallback;
    }
    return this.userDirectory.get(numericId)?.name ?? fallback;
  }

  private resolveUserProfileImage(id?: string): string {
    if (!id) {
      return '';
    }
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      return '';
    }
    return this.userDirectory.get(numericId)?.profileImage ?? '';
  }

  onImageError(issueId: string): void {
    this.imageLoadErrors.add(issueId);
  }

  shouldShowImage(issue: IssueCard): boolean {
    return !!issue.assigneeProfileImage && !this.imageLoadErrors.has(issue.id);
  }

  private patchProjectStatus(projectId: string, status: Project['status']): void {
    const index = this.projects.findIndex(project => project.id === projectId);
    if (index === -1) {
      return;
    }
    this.projects[index] = { ...this.projects[index], status };
  }

  private refreshCurrentProjectIssues(): void {
    this.fetchAllIssues(true);
  }

  private monitorIssueChanges(): void {
    this.issueService.issueChanges$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.refreshCurrentProjectIssues());
  }

  private hydrateIssuesForProject(): void {
    console.log('ALL ISSUES:', this.allIssues);
    console.log('SELECTED PROJECT:', this.selectedProjectId);

    let filteredIssues: Issue[];

    if (!this.selectedProjectId) {
      // No project selected - show ALL issues
      filteredIssues = [...this.allIssues];
      this.selectedProjectStatus = 'active';
    } else {
      // Project selected - filter by project
      const selectedId = Number(this.selectedProjectId);
      filteredIssues = this.allIssues.filter(issue => {
        const projectValue = issue.project;
        const projectId = typeof projectValue === 'object' && projectValue !== null
          ? Number(projectValue.id)
          : Number(projectValue ?? issue.projectId);
        return projectId === selectedId;
      });

      // Derive project status: Completed if all issues done, otherwise Active
      const allCompleted =
        filteredIssues.length > 0 && filteredIssues.every(i => i.status === 'COMPLETED');
      this.selectedProjectStatus = allCompleted ? 'completed' : 'active';
      this.patchProjectStatus(this.selectedProjectId, this.selectedProjectStatus);
    }

    console.log('FILTERED ISSUES:', filteredIssues);
    console.log('STATUSES:', filteredIssues.map(i => i.status));
    console.log('LANE COUNTS - TODO:', filteredIssues.filter(i => i.status === 'TO_DO').length);
    console.log('LANE COUNTS - DEV:', filteredIssues.filter(i => i.status === 'DEVELOPMENT').length);
    console.log('LANE COUNTS - TEST:', filteredIssues.filter(i => i.status === 'TESTING').length);
    console.log('LANE COUNTS - DONE:', filteredIssues.filter(i => i.status === 'COMPLETED').length);

    this.filteredIssues = filteredIssues;
    this.issueCards = filteredIssues.map(issue => this.toIssueCard(issue));
    this.assigneeOptions = Array.from(
      new Set(this.issueCards.map(issue => issue.assigneeName).filter(Boolean))
    ) as string[];

    this.applyFilters();
  }

  openIssue(issueId: string): void {
    if (!issueId) {
      return;
    }
    this.router.navigate(['/issues', issueId]);
  }

  // Retrieves the currently selected project to simplify template bindings.
  get selectedProject(): Project | undefined {
    return this.projects.find(project => project.id === this.selectedProjectId);
  }

  // Provides deterministic ordering while iterating over the lane metadata.
  get laneList(): Array<[IssueLaneKey, { label: string; accent: string }]> {
    return [
      ['TO_DO', this.lanes.TO_DO],
      ['DEVELOPMENT', this.lanes.DEVELOPMENT],
      ['TESTING', this.lanes.TESTING],
      ['COMPLETED', this.lanes.COMPLETED]
    ];
  }

  // Produces deterministic initials for avatar placeholders.
  getInitials(name: string): string {
    if (!name) {
      return 'NA';
    }
    return name
      .split(' ')
      .filter(Boolean)
      .map(part => part[0].toUpperCase())
      .slice(0, 2)
      .join('');
  }

  //Back-fills the current user's profileImage from the user directory when the login response didn't include it under the expected field.
   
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
      this.cd.detectChanges();
    }
  }

  // Delegates to the AuthService so the shared sidebar can trigger logout.
  onLogout(): void {
    this.authService.logout();
  }

  // Shows delete confirmation dialog.
  confirmDeleteProject(): void {
    if (!this.selectedProjectId) {
      return;
    }
    this.showDeleteConfirm = true;
  }

  // Cancels the delete operation.
  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  // Deletes the selected project and all its issues.
  deleteProject(): void {
    if (!this.selectedProjectId || this.isDeletingProject) {
      return;
    }

    this.isDeletingProject = true;
    this.errorMessage = '';

    this.projectService.deleteProject(this.selectedProjectId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          // Remove deleted project from list
          this.projects = this.projects.filter(p => p.id !== this.selectedProjectId);
          // Remove issues belonging to deleted project
          this.allIssues = this.allIssues.filter(issue => {
            const projectValue = issue.project;
            const projectId = typeof projectValue === 'object' && projectValue !== null
              ? Number(projectValue.id)
              : Number(projectValue ?? issue.projectId);
            return projectId !== Number(this.selectedProjectId);
          });
          // Reset selection
          this.selectedProjectId = null;
          this.showDeleteConfirm = false;
          this.isDeletingProject = false;
          this.hydrateIssuesForProject();
        },
        error: error => {
          this.errorMessage = error.error?.message || 'Unable to delete the project. Please try again.';
          this.showDeleteConfirm = false;
          this.isDeletingProject = false;
        }
      });
  }
}
