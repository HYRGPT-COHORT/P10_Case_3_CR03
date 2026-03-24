import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'project-owner',
    pathMatch: 'full'
  },
  {
    path: 'project-owner',
    loadComponent: () =>
      import('./components/project-owner-dashboard/project-owner-dashboard').then(
        m => m.ProjectOwnerDashboard
      )
  },
  {
    path: 'assignee',
    loadComponent: () =>
      import('./components/assignee-dashboard/assignee-dashboard').then(
        m => m.AssigneeDashboard
      )
  }
];

@NgModule({
  imports: [RouterModule.forChild(DASHBOARD_ROUTES)],
  exports: [RouterModule]
})
export class DashboardRoutingModule {}
