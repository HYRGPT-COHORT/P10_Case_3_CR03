import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import { IssueService } from '../../../../core/services/issue';
import { ProjectService } from '../../../../core/services/project';
import { UserService } from '../../../../core/services/user';
import { CreateProjectRequest, User } from '../../../../shared/models';
import {
  allowedCharactersValidator,
  endDateAfterStartValidator,
  summaryCharacterPattern
} from '../../../../shared/validators/form.validators';
import { OwnerSidebarComponent } from '../../../../shared/components/owner-sidebar/owner-sidebar';

@Component({
  selector: 'app-project-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, OwnerSidebarComponent],
  templateUrl: './project-create.html',
  styleUrl: './project-create.css'
})
export class ProjectCreate implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  readonly form = this.fb.nonNullable.group(
    {
      projectName: [
        '',
        [Validators.required, Validators.maxLength(150), allowedCharactersValidator(summaryCharacterPattern)]
      ],
      ownerId: ['', Validators.required],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required]
    },
    { validators: endDateAfterStartValidator('startDate', 'endDate') }
  );

  owners: User[] = [];
  isSubmitting = false;
  errorMessage = '';
  fieldErrors: Partial<Record<'projectName' | 'ownerId' | 'startDate' | 'endDate', string>> = {};
  currentUser: User | null = null;
  stats = {
    projectsCreated: 0,
    issuesCreated: 0
  };

  private destroy$ = new Subject<void>();

  constructor(
    private readonly projectService: ProjectService,
    private readonly userService: UserService,
    private readonly issueService: IssueService,
    private readonly authService: AuthService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user) {
          // Set owner to current user only - no other users allowed
          this.owners = [user];
          this.form.patchValue({ ownerId: user.id });
          this.loadStats(user.id);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get ownerOptions(): User[] {
    // Only show the current logged-in user as the owner option
    return this.currentUser ? [this.currentUser] : [];
  }

  handleSubmit(): void {
    this.clearFieldErrors();
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    const { projectName, ownerId, startDate, endDate } = this.form.getRawValue();
    const resolvedOwner = ownerId || this.currentUser?.id || '';
    const numericOwnerId = this.toNumericId(resolvedOwner);
    if (numericOwnerId === null) {
      this.fieldErrors.ownerId = 'Unable to determine a numeric project owner id.';
      return;
    }
    const payload: CreateProjectRequest = {
      projectName: projectName.trim(),
      projectOwner: numericOwnerId,
      startDate,
      endDate
    };

    this.isSubmitting = true;
    this.errorMessage = '';

    this.projectService.createProject(payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.clearFieldErrors();
        this.form.reset({ projectName: '', ownerId: resolvedOwner, startDate: '', endDate: '' });
        this.router.navigate(['/owner-dashboard']);
        this.refreshCounts(resolvedOwner);
      },
      error: error => {
        this.isSubmitting = false;
        this.handleSubmissionError(error);
      }
    });
  }

  handleReset(): void {
    this.form.reset({
      projectName: '',
      ownerId: this.form.value.ownerId || this.currentUser?.id || '',
      startDate: '',
      endDate: ''
    });
    this.errorMessage = '';
    this.clearFieldErrors();
  }

  handleLogout(): void {
    this.authService.logout();
  }

  trackByOwner(_: number, owner: User): string {
    return owner.id;
  }

  private loadStats(ownerId: string): void {
    this.refreshCounts(ownerId);
  }

  private refreshCounts(ownerId: string): void {
    this.projectService
      .getProjectsByOwner(ownerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe(projects => {
        this.stats.projectsCreated = projects.length;
      });

    this.issueService
      .getIssuesByOwner(ownerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe(issues => {
        this.stats.issuesCreated = issues.length;
      });
  }

  private handleSubmissionError(error: any): void {
    const message = error?.error?.message || error?.message;
    this.clearFieldErrors();
    if (!message) {
      this.errorMessage = 'Unable to create the project. Please retry.';
      return;
    }
    const normalized = message.toLowerCase();
    if (normalized.includes('name')) {
      this.fieldErrors.projectName = message;
      return;
    }
    if (normalized.includes('owner')) {
      this.fieldErrors.ownerId = message;
      return;
    }
    if (normalized.includes('start')) {
      this.fieldErrors.startDate = message;
      return;
    }
    if (normalized.includes('end')) {
      this.fieldErrors.endDate = message;
      return;
    }
    this.errorMessage = message;
  }

  private clearFieldErrors(): void {
    this.fieldErrors = {};
  }

  private toNumericId(value: string): number | null {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  }
}
