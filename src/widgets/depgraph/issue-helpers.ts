import { IssueInfo, IssueLink, IssuePeriod } from "./issue-types.ts";
import { FilterFieldState, FilterState } from "../../../@types/filter-state";
import { getAssignees, isAssigneeKnown } from "./assignee-helpers.ts";
import { calcBusinessDays } from "./time-utils.ts";

// Test if the filter shows one field value.
// An unknown value stays visible. The user must hide a value with the menu only.
// If an unknown value made the issue invisible, the graph would lose issues without
// a message. This occurs when a project uses a value that no other project has.
const isValueVisible = (values: FilterFieldState, value: string | undefined): boolean => {
  if (!value) {
    return true;
  }
  const valueKey = value.toLowerCase();
  return !(valueKey in values) || values[valueKey];
};

// Test if the filter shows the assignee of one issue.
// This differs from isValueVisible. An issue with no assignee uses the showUnassigned
// value, thus the user can hide it. An issue of a project without an assignee field
// always stays visible, because the filter cannot know its assignee.
// An issue with more than one user stays visible while one of the users is shown.
// If one hidden user made the issue invisible, the user would lose the work of a
// colleague who shares the issue.
const isAssigneeVisible = (filter: FilterState, issue: IssueInfo): boolean => {
  if (!isAssigneeKnown(issue)) {
    return true;
  }
  const assignees = getAssignees(issue);
  if (assignees.length === 0) {
    return filter.showUnassigned !== false;
  }
  const values = filter?.assignee || {};
  return assignees.some((ref) => !(ref.key in values) || values[ref.key]);
};

export const filterIssues = (filter: FilterState, issues: Record<string, IssueInfo>) => {
  // Stage 1. These filters give the structure of the graph. An issue that they hide
  // is not a part of the graph any more.
  const structuralIssues = Object.fromEntries(
    Object.entries(issues).filter(([key, issue]) => {
      const state = filter?.state || {};
      const type = filter?.type || {};
      return (
        isValueVisible(state, issue?.state) &&
        isValueVisible(type, issue?.type) &&
        (filter.showWhenLinksUnknown || issue.linksKnown)
      );
    })
  );

  // Stage 2. The assignee filter removes an issue from the view, but the issue stays
  // a part of the structure. Thus a chain root -> A (Ada) -> B (Bob) keeps B when the
  // user hides Ada. Without this stage B would become an orphan and disappear, and
  // the user would lose the work of Bob while looking for the work of Bob.
  const filteredIssues = Object.fromEntries(
    Object.entries(structuralIssues).filter(([key, issue]) =>
      isAssigneeVisible(filter, issue)
    )
  );

  // If we're showing orphans, we're done.
  if (filter.showOrphans) {
    return filteredIssues;
  }

  // Remove orhan issues by first finding all relations and then only keeping
  // issues that has both ends of the relations visible.
  // Use the structural issues here. An issue that only the assignee filter hides
  // still connects its neighbours.
  const relations = Object.entries(structuralIssues)
    .map(([key, issue]) => issue)
    .flatMap((issue: IssueInfo) =>
      [
        ...(issue.showUpstream ? issue.upstreamLinks : []),
        ...(issue.showDownstream ? issue.downstreamLinks : []),
      ].map((link: IssueLink) => ({
        from: issue.id,
        to: link.targetId,
      }))
    )
    // Make sure that the target is visible.
    .filter((x) => x.to in structuralIssues);

  return Object.fromEntries(
    // Only show issues that's shown in the dependency graph,
    // i.e. that they have a visible relation.
    Object.entries(filteredIssues).filter(
      ([key, issue]) =>
        issue.depth === 0 || relations.some((x) => x.from === issue.id || x.to === issue.id)
    )
  );
};

export const estimationToDays = (estimation: IssuePeriod): number => {
  const WORK_HOURS_PER_DAY = 8;
  if (estimation?.minutes) {
    const days = estimation.minutes / (60 * WORK_HOURS_PER_DAY);
    return days;
  }
  return 0;
};

export const getIssueStartEnd = (issue: IssueInfo): { start: Date | null; end: Date | null } => {
  const period: {
    start: Date | null;
    end: Date | null;
  } = { start: null, end: null };

  if (issue?.sprints && issue.sprints.length > 0) {
    const startDates = issue.sprints.map((x) => x.startDate).filter((x) => x != null);
    const endDates = issue.sprints.map((x) => x.endDate).filter((x) => x != null);
    if (startDates.length > 0) {
      period.start = startDates.reduce((a, b) => (a < b ? a : b)) as Date;
    }
    if (endDates.length > 0) {
      period.end = endDates.reduce((a, b) => (a > b ? a : b)) as Date;
    }
  }
  if (issue?.startDate) {
    period.start = issue.startDate;
  }
  if (issue?.dueDate) {
    period.end = issue.dueDate;
  }
  return period;
};

export const getIssueWork = (
  issue: IssueInfo
): { estimatedDays?: number; scheduledDays?: number; workFactor?: number } => {
  let workInfo = {};
  const estimatedDays = estimationToDays(issue.estimation as IssuePeriod);
  if (estimatedDays !== 0) {
    workInfo = { estimatedDays, ...workInfo };
  }
  const { start, end } = getIssueStartEnd(issue);
  const scheduledDays = start && end ? calcBusinessDays(start, end) : null;
  if (scheduledDays) {
    workInfo = { scheduledDays, ...workInfo };
  } else {
    // Done, since workFactor can't be calculated if we don't know the scheduled days.
    return workInfo;
  }
  const workFactor = estimatedDays / scheduledDays;
  return { workFactor, ...workInfo };
};
