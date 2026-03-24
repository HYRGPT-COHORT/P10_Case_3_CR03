import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth';
import { User } from '../../shared/models';
// Guard that validates authentication state and optional role requirements before routing.
export const AuthGuard: CanActivateFn = (route, state): boolean | UrlTree => {
  // Auth service used to hydrate the current user and session metadata.
  const authService = inject(AuthService);
  // Router instance for building redirect UrlTrees when access is denied.
  const router = inject(Router);
  // Flag indicating whether a persisted session is currently active.
  const isAuthenticated = authService.isAuthenticated();
  // Snapshot of the logged-in user used for role comparisons.
  const currentUser = authService.getCurrentUser();
  if (!isAuthenticated || !currentUser) {
    return router.parseUrl('/auth/login');
  }
  // Optional whitelist of roles supplied via route data metadata.
  const allowedRoles = (route.data?.['roles'] ?? []) as User['role'][];
  if (allowedRoles.length && !allowedRoles.includes(currentUser.role)) {
    const fallback = currentUser.role === 'project_owner' ? '/owner-dashboard' : '/assignee-dashboard';
    return router.parseUrl(fallback);
  }
  return true;
};

