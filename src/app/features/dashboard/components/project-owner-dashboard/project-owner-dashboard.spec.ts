import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProjectOwnerDashboard } from './project-owner-dashboard';

describe('ProjectOwnerDashboard', () => {
  let component: ProjectOwnerDashboard;
  let fixture: ComponentFixture<ProjectOwnerDashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectOwnerDashboard],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectOwnerDashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
