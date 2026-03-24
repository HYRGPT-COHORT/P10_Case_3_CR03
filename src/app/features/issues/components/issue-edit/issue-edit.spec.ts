import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueEdit } from './issue-edit';

describe('IssueEdit', () => {
  let component: IssueEdit;
  let fixture: ComponentFixture<IssueEdit>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueEdit],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueEdit);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
