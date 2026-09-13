import type { AssigneeRef, IssueInfo } from "./issue-types.ts";

export const ASSIGNED_LABEL = "Assigned";
export const UNASSIGNED_LABEL = "Unassigned";

// True when the project of the issue has an assignee field.
// An issue without the field must stay visible. The filter cannot know its assignee.
export const isAssigneeKnown = (issue: IssueInfo): boolean => issue?.assigneeKnown === true;

// The users of one issue. An empty array means that the issue has no assignee.
export const getAssignees = (issue: IssueInfo): Array<AssigneeRef> => issue?.assignees ?? [];

// The text of the assignee line of the node label.
// An issue with more than one user shows all names.
export const getAssigneeLabel = (issue: IssueInfo): string => {
  const assignees = getAssignees(issue);
  if (assignees.length === 0) {
    return UNASSIGNED_LABEL;
  }
  return assignees.map((ref) => ref.name).join(", ");
};

// Collect the users that the loaded issues have, sorted by name.
// The assignee field has no bundle, thus FieldInfo cannot hold this list and it must
// come from the issues. Read the unfiltered issues. If you read the filtered issues,
// a user that the filter hides leaves the menu and the user cannot show it again.
export const getAssigneeValues = (issues: {
  [key: string]: IssueInfo;
}): Array<AssigneeRef> => {
  const byKey = new Map<string, string>();
  for (const issue of Object.values(issues)) {
    for (const ref of getAssignees(issue)) {
      if (!byKey.has(ref.key)) {
        byKey.set(ref.key, ref.name);
      }
    }
  }
  return [...byKey.entries()]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

// True when at least one loaded issue has an assignee field.
// Use it to hide the assignee menus when no project uses the field.
export const hasAssigneeData = (issues: { [key: string]: IssueInfo }): boolean =>
  Object.values(issues).some((issue) => isAssigneeKnown(issue));
