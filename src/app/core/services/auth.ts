import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { Router } from '@angular/router';
import { User, LoginRequest, SignupRequest } from '../../shared/models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly loginUrl = 'http://localhost:8888/api/users/login';
  private readonly signupUrl = 'http://localhost:8888/api/users';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  private hasAttemptedRestore = false;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.restoreSessionFromStorage();
  }

  // Authenticates credentials against the backend and persists the returned user to localStorage for the AuthGuard.
  login(credentials: LoginRequest): Observable<User | null> {
    return this.http.post<any>(this.loginUrl, credentials).pipe(
      map(response => {
        const user = this.mapResponseToUser(response);
        if (user) {
          this.storeUser(user);
        }
        return user;
      })
    );
  }

  // Registers a new user account with the backend.
  signup(userData: SignupRequest): Observable<User | null> {
    return this.http.post<any>(this.signupUrl, userData).pipe(
      map(response => this.mapResponseToUser(response))
    );
  }

  // Clears the session and navigates to login.
  logout(): void {
    localStorage.removeItem('user');
    this.currentUserSubject.next(null);
    this.hasAttemptedRestore = false;
    this.router.navigate(['/auth/login']);
  }

  // Returns true when a user is stored in memory or localStorage.
  isAuthenticated(): boolean {
    if (!this.currentUserSubject.value) {
      this.restoreSessionFromStorage();
    }
    return !!this.currentUserSubject.value;
  }

  // Synchronous snapshot of the logged-in user.
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  // Updates the stored user profile and persists to localStorage.
  // Used by dashboard components to enrich the user after directory loads.
  updateCurrentUser(updatedUser: User): void {
    this.storeUser(updatedUser);
  }

  // Maps the flat backend UserResponseDTO to the frontend User model.
  // Backend may return the image as profileImage, profileImageUrl, or avatar.
  private mapResponseToUser(response: any): User | null {
    if (!response) {
      return null;
    }

    return {
      id: String(response.userId ?? ''),
      email: response.email ?? '',
      name: response.name ?? '',
      profileImage: response.profileImage ?? response.profileImageUrl ?? response.avatar ?? '',
      role: this.normalizeRole(response.role),
      createdAt: new Date()
    };
  }

  // Maps backend role strings (PROJECT_OWNER, ASSIGNEE) to frontend values.
  private normalizeRole(roleValue: unknown): 'project_owner' | 'assignee' {
    const normalized = (roleValue ?? '').toString().toLowerCase();
    if (normalized.includes('owner')) {
      return 'project_owner';
    }
    return 'assignee';
  }

  // Persists user to localStorage and updates the BehaviorSubject.
  private storeUser(user: User): void {
    localStorage.setItem('user', JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  // Restores the user from localStorage on app startup (once).
  private restoreSessionFromStorage(): void {
    if (this.hasAttemptedRestore) {
      return;
    }
    this.hasAttemptedRestore = true;

    const userJson = localStorage.getItem('user');
    if (!userJson || userJson === 'undefined' || userJson === 'null') {
      localStorage.removeItem('user');
      return;
    }

    try {
      const stored = JSON.parse(userJson);
      const hydratedUser: User = {
        ...stored,
        createdAt: stored?.createdAt ? new Date(stored.createdAt) : new Date()
      };
      this.currentUserSubject.next(hydratedUser);
    } catch {
      localStorage.removeItem('user');
    }
  }
}


