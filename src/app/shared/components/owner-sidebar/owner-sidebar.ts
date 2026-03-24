import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { User } from '../../models';

@Component({
  selector: 'app-owner-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './owner-sidebar.html',
  styleUrl: './owner-sidebar.css'
})
export class OwnerSidebarComponent {
  /** Currently authenticated owner whose initials and email are displayed. */
  @Input() user: User | null = null;
  /** Aggregate number of projects created by the owner. */
  @Input() projectsCreated = 0;
  /** Aggregate number of issues created by the owner. */
  @Input() issuesCreated = 0;
  /** Emits whenever the logout CTA is triggered. */
  @Output() logout = new EventEmitter<void>();
  /** Tracks if the profile image failed to load. */
  imageLoadError = false;

  /** Handler for image load errors - triggers fallback to initials. */
  onImageError(): void {
    this.imageLoadError = true;
  }

  /** Returns the initials for the avatar placeholder. */
  get initials(): string {
    const source = this.user?.name || this.user?.email || 'NA';
    return source
      .split(' ')
      .filter(Boolean)
      .map(part => part[0].toUpperCase())
      .slice(0, 2)
      .join('') || 'NA';
  }

  /** Emits a logout event that container components can act upon. */
  handleLogout(): void {
    this.logout.emit();
  }
}
