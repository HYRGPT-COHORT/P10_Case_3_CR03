import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, NonNullableFormBuilder } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth';
import { SignupRequest } from '../../../../shared/models';
import { ROLE_OPTIONS, VALIDATION_MESSAGES, VALIDATION_PATTERNS } from '../../../../shared/constants';
type SignupFormControls = {
  name: FormControl<string>;
  email: FormControl<string>;
  password: FormControl<string>;
  profileImage: FormControl<string>;
  role: FormControl<string>;
};
type ValidationMessage = Partial<{
  required: string;
  pattern: string;
  minlength: string;
}>;
@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrls: ['./signup.css']
})
export class SignupComponent implements OnInit {
  // Holds the reactive form structure used to register new users.
  signupForm!: FormGroup<SignupFormControls>;
  // Provides dropdown data for selecting the role type.
  roleOptions = ROLE_OPTIONS;
  // Reuses centralized validation copy for consistent messaging.
  validationMessages = VALIDATION_MESSAGES;
  // Shares validation patterns for hooking into Validators.pattern.
  validationPatterns = VALIDATION_PATTERNS;
  // Disables submit button while the API request is inflight.
  isSubmitting = false;
  // Stores API error responses for display near the form.
  errorMessage = '';
  // Reflects a successful account creation event to the user.
  successMessage = '';
  // Maps form control names to validation message keys to keep lookups type-safe.
  private readonly fieldMessageMap: Record<keyof SignupFormControls, keyof typeof VALIDATION_MESSAGES> = {
    name: 'NAME',
    email: 'EMAIL',
    password: 'PASSWORD',
    profileImage: 'PROFILE_IMAGE',
    role: 'ROLE'
  };
  // Wires up services required to create an account and redirect the user afterward.
  constructor(
    private fb: NonNullableFormBuilder,
    private authService: AuthService,
    private router: Router
  ) {}
  // Configures the reactive form with strict validators for every control.
  ngOnInit(): void {
    this.signupForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.pattern(this.validationPatterns.EMAIL)]],
      password: ['', [Validators.required, Validators.pattern(this.validationPatterns.PASSWORD)]],
      profileImage: ['', [Validators.required, Validators.pattern(this.validationPatterns.IMAGE_URL)]],
      role: ['', Validators.required]
    });
  }
  // Sends the signup payload to the API once the form passes all client-side guards.
  onSubmit(): void {
    if (this.signupForm.invalid) {
      Object.values(this.signupForm.controls).forEach(control => control.markAsTouched());
      return;
    }
    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';
    const signupData: SignupRequest = this.signupForm.getRawValue() as SignupRequest;
    this.authService.signup(signupData).subscribe({
      next: () => {
        this.successMessage = 'Account created successfully! Redirecting to login...';
        this.signupForm.reset({
          name: '',
          email: '',
          password: '',
          profileImage: '',
          role: ''
        });
        setTimeout(() => this.router.navigate(['/auth/login']), 1800);
      },
      error: (error) => {
        this.errorMessage = error.error?.message || 'Signup failed. Please try again.';
        this.isSubmitting = false;
        this.successMessage = '';
      },
      complete: () => {
        this.isSubmitting = false;
      }
    });
  }
  // Indicates whether the provided control should surface its validation message.
  isFieldInvalid(fieldName: keyof SignupFormControls): boolean {
    const field = this.signupForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }
  // Resolves the highest priority validation message for the requested control.
  getFieldError(fieldName: keyof SignupFormControls): string {
    const field = this.signupForm.get(fieldName);
    if (!field || !field.errors) {
      return '';
    }
    const messages = this.validationMessages[this.fieldMessageMap[fieldName]] as ValidationMessage;
    if (field.errors['required']) {
      return messages?.required ?? 'This field is required';
    }
    if (field.errors['minlength']) {
      return messages?.minlength ?? `Minimum length is ${field.errors['minlength'].requiredLength} characters`;
    }
    if (field.errors['pattern']) {
      return messages?.pattern ?? 'Invalid format';
    }
    return '';
  }
}