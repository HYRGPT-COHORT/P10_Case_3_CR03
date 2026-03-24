import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { User } from '../../shared/models';

interface RawUser {
  userId?: number | string;
  id?: number | string;
  email?: string;
  name?: string;
  fullName?: string;
  profileImage?: string;
  profileImageUrl?: string;
  avatar?: string;
  role?: string;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly baseUrl = 'http://localhost:8888/api/users';

  constructor(private readonly http: HttpClient) {}

  // Returns every user so dropdowns can be populated.
  getAllUsers(): Observable<User[]> {
    return this.http
      .get<RawUser[]>(this.baseUrl)
      .pipe(map(users => users.map(user => this.toUser(user))));
  }

  private toUser(raw: RawUser): User {
    const id = raw.userId ?? raw.id ?? this.generateId('user');
    return {
      id: String(id),
      email: raw.email ?? '',
      name: raw.name ?? raw.fullName ?? 'Unknown User',
      profileImage: raw.profileImage ?? raw.profileImageUrl ?? raw.avatar ?? '',
      role: this.normalizeRole(raw.role),
      createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date()
    };
  }

  private normalizeRole(value?: string): User['role'] {
    const normalized = (value ?? '').toLowerCase();
    if (normalized.includes('owner')) {
      return 'project_owner';
    }
    return 'assignee';
  }

  private generateId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
