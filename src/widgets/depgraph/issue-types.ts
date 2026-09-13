export type DirectionType = "INWARD" | "OUTWARD" | "BOTH";
export type LinkType = string;

export interface Relation {
  direction: DirectionType;
  type: LinkType;
}

export interface CustomField {
  name: string;
  value: any;
}

// One user of the assignee field.
// The key is the login of the user. A login is unique. Two users can have the same
// full name, thus a full name is not a correct key.
export interface AssigneeRef {
  key: string;
  name: string;
}

export interface Relations {
  upstream: Array<Relation>;
  downstream: Array<Relation>;
}

export interface IssueLink {
  targetId: string;
  targetIdReadable: string;
  type: LinkType;
  direction: DirectionType;
  targetToSource: string;
  sourceToTarget: string;
  aggregation: boolean;
}

export interface IssuePeriod {
  presentation: string;
  minutes: number;
}

export interface SprintType {
  name: string;
  startDate: Date | null;
  endDate: Date | null;
}

export interface IssueInfo {
  id: string;
  idReadable: string;
  isDraft: boolean;
  summary: string;
  projectId?: string; // Internal project ID. A draft can have no project.
  projectShortName?: string;
  type?: string;
  state?: string;
  sprints?: Array<SprintType>;
  // The users of the assignee field. An empty array means that the field has no user.
  assignees?: Array<AssigneeRef>;
  // False when the project has no assignee field, or when the field is not found.
  // Such an issue always stays visible. The filter must not hide it.
  assigneeKnown?: boolean;
  // The names of the users as one text. Use it for display only.
  assignee?: string;
  startDate: Date | null;
  dueDate: Date | null;
  estimation: IssuePeriod | null;
  resolved: boolean;
  depth: number; // Root node has depth 0.
  upstreamLinks: Array<IssueLink>;
  downstreamLinks: Array<IssueLink>;
  linksKnown: boolean;
  showUpstream: boolean;
  showDownstream: boolean;
  extraFields: Array<CustomField>;
}
