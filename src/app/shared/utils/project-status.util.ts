import { Issue, Project } from '../models';

/**
 * Derives a project's status from the health of its issues.
 * Returns 'completed' only when every issue is completed; otherwise defaults to 'active'.
 */
export function deriveProjectStatusFromIssues(issues: Issue[]): Project['status'] {
  if (!issues?.length) {
    return 'active';
  }

  const allCompleted = issues.every(issue => issue.status === 'COMPLETED');
  return allCompleted ? 'completed' : 'active';
}
