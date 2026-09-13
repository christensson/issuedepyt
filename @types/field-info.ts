// Information about one value of a state or type field.
// The value name keeps its original case. Use it for display.
export type FieldValueInfo = {
  name: string;
  archived: boolean;
  background: string;
  foreground: string;
};

// Information about one state or type field in one project.
// The keys of values are the value names in lower case.
// Lower case keys make the lookup independent of the case that each project uses.
export type FieldInfoField = {
  name: string;
  values: { [lowerCaseValueName: string]: FieldValueInfo };
};

export type FieldInfoKey = "stateField" | "typeField";

// Field information for one project.
export type ProjectFieldInfo = {
  projectId: string;
  shortName?: string;
  stateField?: FieldInfoField;
  typeField?: FieldInfoField;
};

// Field information for all projects in the graph.
// The stateField and typeField members hold the union of the values of all projects.
// The menus use the union. The colors come from the project of each issue.
export type FieldInfo = {
  stateField?: FieldInfoField;
  typeField?: FieldInfoField;
  projects: { [projectId: string]: ProjectFieldInfo };
};

export const EMPTY_FIELD_INFO: FieldInfo = { projects: {} };
