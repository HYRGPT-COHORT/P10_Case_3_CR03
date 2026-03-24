import { CommonModule, DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Issue } from '../../../shared/models';

@Component({
  selector: 'app-assignee-issue-card',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './assignee-issue-card.html',
  styleUrl: './assignee-issue-card.css'
})
export class AssigneeIssueCardComponent {
  /** Issue payload rendered inside the tile. */
  @Input({ required: true }) issue!: Issue;
  /** Optional profile image displayed beside the assignee metadata. */
  @Input() avatarUrl = '';
  /** Emits the identifier of the card when users request detailed navigation. */
  @Output() openIssue = new EventEmitter<string>();

  /** CSS-friendly class tied to the issue priority. */
  get priorityClass(): string {
    if (!this.issue) {
      return 'priority medium';
    }
    const lookup: Record<Issue['priority'], string> = {
      LOW: 'priority low',
      MEDIUM: 'priority medium',
      HIGH: 'priority high'
    };
    return lookup[this.issue.priority] ?? 'priority medium';
  }

  /** Derived initials used when the assignee lacks a profile image. */
  get initials(): string {
    const source = this.issue?.assigneeName || 'AA';
    return source
      .split(' ')
      .filter(Boolean)
      .map(part => part.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('') || 'AA';
  }

  /** Emits the navigation event for the parent board. */
  handleOpen(): void {
    if (!this.issue?.id) {
      return;
    }
    this.openIssue.emit(this.issue.id);
  }
}
