import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth-guard';
export const routes: Routes = [
  {
    path: '',
    redirectTo: 'auth/login',
    pathMatch: 'full'
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth-routing-module').then(m => m.AUTH_ROUTES)
  },
  {
    path: 'owner-dashboard',
    canActivate: [AuthGuard],
    data: { roles: ['project_owner'] },
    loadComponent: () =>
      import('./features/dashboard/components/project-owner-dashboard/project-owner-dashboard').then(
        m => m.ProjectOwnerDashboard
      )
  },
  {
    path: 'assignee-dashboard',
    canActivate: [AuthGuard],
    data: { roles: ['assignee'] },
    loadComponent: () =>
      import('./features/dashboard/components/assignee-dashboard/assignee-dashboard').then(
        m => m.AssigneeDashboard
      )
  },
  {
    path: 'assignee/issues/:id',
    canActivate: [AuthGuard],
    data: { roles: ['assignee'] },
    loadComponent: () =>
      import('./features/dashboard/components/assignee-issue-detail/assignee-issue-detail').then(
        m => m.AssigneeIssueDetail
      )
  },
  {
    path: 'dashboard',
    canActivate: [AuthGuard],
    loadChildren: () => import('./features/dashboard/dashboard-module').then(m => m.DashboardModule)
  },
  {
    path: 'projects',
    canActivate: [AuthGuard],
    loadChildren: () => import('./features/projects/projects-module').then(m => m.ProjectsModule)
  },
  {
    path: 'issues',
    canActivate: [AuthGuard],
    loadChildren: () => import('./features/issues/issues-module').then(m => m.IssuesModule)
  },
  {
    path: '**',
    redirectTo: 'auth/login'
  }
];