import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssigneeDashboard } from './assignee-dashboard';

describe('AssigneeDashboard', () => {
  let component: AssigneeDashboard;
  let fixture: ComponentFixture<AssigneeDashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssigneeDashboard],
    }).compileComponents();

    fixture = TestBed.createComponent(AssigneeDashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
