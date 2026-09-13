import type {
  FieldInfo,
  FieldInfoField,
  FieldInfoKey,
  FieldValueInfo,
} from "../../../@types/field-info";
import type { ColorPaletteItem } from "./colors";
import type { IssueInfo } from "./issue-types.ts";

// Find the information about one field value.
// Use the project of the issue first. Each project has its own colors.
// If the project is unknown, or if the project has no such field, use the union of
// the values of all projects. A draft can have no project. The union keeps the
// behavior correct when only one project is in the graph.
const getFieldValues = (
  fieldInfo: FieldInfo | undefined,
  key: FieldInfoKey,
  projectId: string | undefined,
): FieldInfoField["values"] | undefined => {
  if (!fieldInfo) {
    return undefined;
  }
  if (projectId) {
    const projectValues = fieldInfo.projects[projectId]?.[key]?.values;
    if (projectValues) {
      return projectValues;
    }
  }
  return fieldInfo[key]?.values;
};

export const getFieldValueInfo = (
  fieldInfo: FieldInfo | undefined,
  key: FieldInfoKey,
  projectId: string | undefined,
  valueName: string | undefined,
): FieldValueInfo | undefined => {
  if (!valueName) {
    return undefined;
  }
  const values = getFieldValues(fieldInfo, key, projectId);
  return values?.[valueName.toLowerCase()];
};

// Find the colors of the state of one issue.
// Return undefined if the state has no color. The caller must then use a default.
export const getIssueStateColor = (
  issue: IssueInfo,
  fieldInfo: FieldInfo | undefined,
): ColorPaletteItem | undefined => {
  const valueInfo = getFieldValueInfo(fieldInfo, "stateField", issue.projectId, issue.state);
  if (!valueInfo || !valueInfo.background) {
    return undefined;
  }
  return { bg: valueInfo.background, fg: valueInfo.foreground };
};

// Collect the field values that the loaded issues use.
// The menus show these values only. Without this limit the menus can show a very long
// list when the graph contains many projects.
export const getUsedValueKeys = (
  issues: { [key: string]: IssueInfo },
  field: "state" | "type",
): Set<string> => {
  const used = new Set<string>();
  for (const issue of Object.values(issues)) {
    const value = issue[field];
    if (value) {
      used.add(value.toLowerCase());
    }
  }
  return used;
};
