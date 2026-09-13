export type FilterFieldState = {
  [key: string]: boolean;
};

// The fields that get their values from a project field bundle.
// FieldInfo holds these values. The expression `${BundleFilterKey}Field` must stay
// assignable to FieldInfoKey.
export type BundleFilterKey = "state" | "type";

export type FilterState = {
  state?: FilterFieldState;
  type?: FilterFieldState;
  // The users to show. The keys are the keys of AssigneeRef.
  // The assignee field has no bundle, thus it is not a BundleFilterKey.
  assignee?: FilterFieldState;
  // Show the issues that have no assignee.
  // This is a separate value and not a key in assignee. A key could be the same as
  // the key of a user or a group with the name "Unassigned".
  showUnassigned: boolean;
  showOrphans: boolean;
  showWhenLinksUnknown: boolean;
};
