import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Issue } from '../../../shared/models';
import {
  allowedCharactersValidator,
  positiveIntegerValidator,
  summaryCharacterPattern
} from '../../../shared/validators/form.validators';

export type IssueFormGroup = FormGroup<{
  title: FormControl<string>;
  description: FormControl<string>;
  projectId: FormControl<string>;
  type: FormControl<Issue['type']>;
  priority: FormControl<Issue['priority']>;
  assigneeId: FormControl<string>;
  sprint: FormControl<string>;
  storyPoints: FormControl<string>;
  status: FormControl<Issue['status']>;
  tags: FormControl<string>;
}>;

export const ISSUE_PRIORITY_OPTIONS: Array<{ label: string; value: Issue['priority'] }> = [
  { label: 'Low', value: 'LOW' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'High', value: 'HIGH' }
];

export const ISSUE_TYPE_OPTIONS: Array<{ label: string; value: Issue['type'] }> = [
  { label: 'Task', value: 'TASK' },
  { label: 'Bug', value: 'BUG' },
  { label: 'Story', value: 'STORY' }
];

export const ISSUE_STATUS_OPTIONS: Array<{ label: string; value: Issue['status'] }> = [
  { label: 'To Do', value: 'TO_DO' },
  { label: 'Development', value: 'DEVELOPMENT' },
  { label: 'Testing', value: 'TESTING' },
  { label: 'Completed', value: 'COMPLETED' }
];

export function buildIssueForm(fb: FormBuilder, includeStatus = false): IssueFormGroup {
  const form = fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(100), allowedCharactersValidator(summaryCharacterPattern)]],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
    projectId: ['', Validators.required],
    type: ['TASK' as Issue['type'], Validators.required],
    priority: ['MEDIUM' as Issue['priority'], Validators.required],
    assigneeId: ['', Validators.required],
    sprint: ['', [Validators.required, positiveIntegerValidator()]],
    storyPoints: ['', [Validators.required, positiveIntegerValidator()]],
    status: ['TO_DO' as Issue['status']],
    tags: ['', [Validators.maxLength(100)]]
  });

  if (includeStatus) {
    form.get('status')?.addValidators(Validators.required);
  }

  return form as IssueFormGroup;
}
