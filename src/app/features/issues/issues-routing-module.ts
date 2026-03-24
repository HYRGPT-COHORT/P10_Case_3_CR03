import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'create',
    pathMatch: 'full'
  },
  {
    path: 'create',
    loadComponent: () =>
      import('./components/issue-create/issue-create').then(m => m.IssueCreate)
  },
  {
    path: ':issueId/edit',
    loadComponent: () =>
      import('./components/issue-edit/issue-edit').then(m => m.IssueEdit)
  },
  {
    path: ':issueId',
    loadComponent: () =>
      import('./components/issue-detail/issue-detail').then(m => m.IssueDetail)
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class IssuesRoutingModule {}
