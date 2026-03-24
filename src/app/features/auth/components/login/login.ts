import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth';
import { LoginRequest } from '../../../../shared/models';
import { VALIDATION_MESSAGES, VALIDATION_PATTERNS } from '../../../../shared/constants';
type LoginFormModel = LoginRequest;
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  // Holds the template-driven form model bound to the login UI.
  loginData: LoginFormModel = {
    email: '',
    password: ''
  };
  // Exposes shared validation copy for reuse inside the template.
  validationMessages = VALIDATION_MESSAGES;
  // Shares the reusable regex patterns with the template for inline validation.
  validationPatterns = VALIDATION_PATTERNS;
  // Prevents duplicate submissions while awaiting API confirmation.
  isSubmitting = false;
  // Captures authentication failures returned from the API.
  errorMessage = '';

  // Injects authentication and navigation services for the login workflow.
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  // Validates the template-driven form before delegating to the authentication API.
  onSubmit(form: NgForm): void {
    if (form.invalid) {
      Object.values(form.controls).forEach(control => control.markAsTouched());
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    const payload: LoginRequest = {
      email: this.loginData.email,
      password: this.loginData.password
    };

    this.authService.login(payload).subscribe({
      next: (user) => {
        if (!user) {
          this.errorMessage = 'Unable to retrieve your profile. Please try again.';
          this.isSubmitting = false;
          return;
        }

        const targetRoute = user.role === 'project_owner'
          ? '/owner-dashboard'
          : '/assignee-dashboard';

        this.router.navigate([targetRoute]);
      },
      error: (error) => {
        this.errorMessage = error.error?.message || 'Login failed. Please check your credentials.';
        this.isSubmitting = false;
      },
      complete: () => {
        this.isSubmitting = false;
      }
    });
  }

  // Helps templates determine whether a control should display its validation errors.
  isFieldInvalid(field: NgModel | null): boolean {
    if (!field) {
      return false;
    }
    const isInvalid = !!field.invalid;
    const isDirty = !!field.dirty;
    const isTouched = !!field.touched;

    return isInvalid && (isDirty || isTouched);
  }
}