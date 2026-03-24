import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { User } from '../../../shared/models';

@Component({
  selector: 'app-assignee-sidebar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './assignee-sidebar.html',
  styleUrl: './assignee-sidebar.css'
})
export class AssigneeSidebarComponent {
  /** Logged-in assignee whose profile information is rendered. */
  @Input({ required: true }) user!: User;
  /** Total number of issues assigned to the user, displayed for quick context. */
  @Input() assignedIssueCount = 0;
  /** Emits when the logout control is activated so parent containers can handle navigation. */
  @Output() logout = new EventEmitter<void>();
  /** Tracks if the profile image failed to load. */
  imageLoadError = false;

  /** Handler for image load errors - triggers fallback to initials. */
  onImageError(): void {
    this.imageLoadError = true;
  }

  /** Derived initials used as a fallback when no profile image is available. */
  get initials(): string {
    if (!this.user?.name) {
      return 'AA';
    }
    return this.user.name
      .split(' ')
      .filter(Boolean)
      .map(part => part.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('') || 'AA';
  }

  /** Emits the logout event for the container once the button is clicked. */
  onLogout(): void {
    this.logout.emit();
  }
}
