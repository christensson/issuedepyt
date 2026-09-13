import type { FieldInfo, FieldInfoField, ProjectFieldInfo } from "../../../@types/field-info";
import type { HostAPI } from "../../../@types/globals";
import { createLimiter, MAX_CONCURRENT_REQUESTS } from "./async-utils.ts";
import type { Settings } from "../../../@types/settings";
import type {
  AssigneeRef,
  CustomField,
  IssueInfo,
  IssueLink,
  IssuePeriod,
  Relation,
  Relations,
} from "./issue-types.ts";

export type FollowDirection = "upstream" | "downstream";
export type FollowDirections = Array<FollowDirection>;

// All requests of the module share one limiter.
const limitRequests = createLimiter(MAX_CONCURRENT_REQUESTS);

async function fetchIssueInfo(host: HostAPI, issueID: string): Promise<any> {
  const fields = `
    id,idReadable,summary,resolved,isDraft,
    project(id,shortName),
    customFields(
      name,
      value(name,login,fullName,startDate,releaseDate,presentation,minutes,text),
      projectCustomField(
        field(fieldType(id)),
        bundle(
          values(
            name,
            archived,
            color(background,foreground)
          )
        )
      )
    )`.replace(/\s+/g, "");

  const issue = await limitRequests(() =>
    host.fetchYouTrack(`issues/${issueID}`, {
      query: {
        fields,
      },
    }),
  );

  return issue;
}

// Do not request bundle values here.
// A field selector applies to every custom field. It cannot select one field.
// A request for bundle values returns the values of all bundle fields, for example
// Priority, Subsystem and Fix versions. Each linked issue repeats these values.
// This makes the response very large. Use fetchProjectFieldInfo to read the values
// one time for each project.
async function fetchIssueLinks(host: HostAPI, issueID: string): Promise<any> {
  const linkFields = `
    direction,
    linkType(name,sourceToTarget,targetToSource,aggregation),
    issues(
      id,idReadable,summary,resolved,isDraft,
      project(id,shortName),
      customFields(
        name,
        value(name,login,fullName,startDate,releaseDate,presentation,minutes,text),
        projectCustomField(
          field(fieldType(id))
        )
      )
    )`.replace(/\s+/g, "");

  // Use the limiter. An issue can have many links, and without the limiter the
  // code starts one request for each of them at the same time.
  const issue = await limitRequests(() =>
    host.fetchYouTrack(`issues/${issueID}/links`, {
      query: {
        fields: linkFields,
      },
    }),
  );

  return issue;
}

const getCustomField = (
  name: string | undefined,
  fields: Array<{ name: string; value: any }>,
): any => {
  if (name === undefined) {
    return null;
  }
  const field = fields.find((field) => field.name === name);
  return field;
};

// Read the value of a custom field that is already found.
// Use this function when the field is found by type and not by name.
const getFieldValue = (field: any): any => {
  if (!field || field.value == null) {
    return null;
  }
  const type = field.$type;
  const value = field.value;
  if (type === "SimpleIssueCustomField") {
    if (field.projectCustomField.field.fieldType.id === "date and time") {
      return new Date(value);
    } else {
      return value;
    }
  }
  if (type === "DateIssueCustomField") {
    return new Date(value);
  }
  if (type === "TextIssueCustomField") {
    return value.text;
  }
  if (type === "PeriodIssueCustomField") {
    return { presentation: value.presentation, minutes: value.minutes } as IssuePeriod;
  }
  if (
    type === "SingleBuildIssueCustomField" ||
    type === "SingleEnumIssueCustomField" ||
    type === "SingleGroupIssueCustomField" ||
    type === "SingleOwnedIssueCustomField" ||
    type === "StateIssueCustomField" ||
    type === "StateMachineIssueCustomField"
  ) {
    return value.name;
  }
  if (type === "SingleUserIssueCustomField") {
    return value.fullName ?? value.name;
  }
  if (type === "MultiUserIssueCustomField") {
    return value.map((item: any) => item.fullName ?? item.name);
  }
  if (
    type === "MultiEnumIssueCustomField" ||
    type === "MultiGroupIssueCustomField" ||
    type === "MultiOwnedIssueCustomField" ||
    type === "MultiBuildIssueCustomField"
  ) {
    return value.map((item: any) => item.name);
  }
  if (type === "SingleVersionIssueCustomField") {
    return [
      {
        name: value.name,
        startDate: value.startDate != null ? new Date(value.startDate) : null,
        endDate: value.releaseDate != null ? new Date(value.releaseDate) : null,
      },
    ];
  }
  if (type === "MultiVersionIssueCustomField") {
    return value.map((item: any) => ({
      name: item.name,
      startDate: item.startDate != null ? new Date(item.startDate) : null,
      endDate: item.releaseDate != null ? new Date(item.releaseDate) : null,
    }));
  }
  console.log("Warning! Unknown custom field type for field", field);
  return null;
};

const getCustomFieldValue = (
  name: string | undefined,
  fields: Array<{ name: string; value: any }>,
): any => getFieldValue(getCustomField(name, fields));

// The type of the state field of a project. YouTrack sends this type in the $type
// member of the issue custom field. It does not send the type of the project custom
// field. Do not use projectCustomField.$type. That type is StateProjectCustomField
// and it never matches these values.
const STATE_FIELD_TYPES = ["StateIssueCustomField", "StateMachineIssueCustomField"];

// Find a custom field by name. Try an exact match first. Then try a match that
// ignores the case. Different projects can use a different case for the same name.
const findFieldByName = (customFields: Array<any>, name: string | undefined): any => {
  if (!name) {
    return undefined;
  }
  return (
    customFields.find((field) => field?.name === name) ??
    customFields.find((field) => field?.name?.toLowerCase() === name.toLowerCase())
  );
};

// Find the state field of a project.
// The configured name has priority. A project can have more than one field of a state
// type, for example State and Verification State. Only the configured name tells which
// field the user wants. If the name does not match, find the field by its type. This
// makes the state field known also in a project that uses a different name.
const resolveStateField = (customFields: Array<any>, settings: Settings): any =>
  findFieldByName(customFields, settings?.stateField) ??
  customFields.find((field) => STATE_FIELD_TYPES.includes(field?.$type));

// Find the type field of a project.
// A type field has no special $type. It is a usual enum field and looks the same as
// Priority or Severity. Thus find it by name only. Do not guess. A wrong guess shows
// incorrect values in the menus and can hide issues.
const resolveTypeField = (customFields: Array<any>, settings: Settings): any =>
  findFieldByName(customFields, settings?.typeField);

// Find the assignee field of a project.
// Use the configured name only. Do not find the field by its type. A project usually
// has more user fields, for example Reviewer, QA Owner and Reporter. A wrong field
// puts the issues of one user under the name of another user.
const resolveAssigneeField = (customFields: Array<any>, settings: Settings): any =>
  findFieldByName(customFields, settings?.assigneeField);

// Read the users of the assignee field.
// A SingleUserIssueCustomField gives one user. A MultiUserIssueCustomField gives an
// array of users, and an empty array when it has no user. Read the raw value here.
// getFieldValue gives a text and loses the login.
const getAssigneeRefs = (field: any): Array<AssigneeRef> => {
  const value = field?.value;
  if (value == null) {
    return [];
  }
  const users = Array.isArray(value) ? value : [value];
  return users
    .filter((user: any) => user != null)
    .map((user: any) => ({
      key: (user.login ?? user.id ?? user.fullName ?? user.name ?? "").toLowerCase(),
      name: user.fullName ?? user.name ?? user.login ?? "",
    }))
    .filter((ref: AssigneeRef) => ref.key.length > 0);
};

// Read the assignee members of one issue.
// assigneeKnown tells if the project has the field. An issue of a project without the
// field must stay visible. Thus the filter needs this information.
const getAssigneeInfo = (
  rawIssue: any,
  settings: Settings,
): { assignees: Array<AssigneeRef>; assigneeKnown: boolean; assignee: string | undefined } => {
  const customFields: Array<any> = rawIssue?.customFields ?? [];
  const field = resolveAssigneeField(customFields, settings);
  if (!field) {
    return { assignees: [], assigneeKnown: false, assignee: undefined };
  }
  const assignees = getAssigneeRefs(field);
  return {
    assignees,
    assigneeKnown: true,
    // Keep this member undefined when the issue has no user. The issue info card and
    // the CSV export show a row only when the member has a value.
    assignee: assignees.length > 0 ? assignees.map((ref) => ref.name).join(", ") : undefined,
  };
};

// Read the value of a state or type field as a string.
// A multi value field gives an array. An array is not a correct key for the filter.
// Such a value would hide the issue. Thus accept a string only.
const getFieldValueAsString = (field: any): string | undefined => {
  const value = getFieldValue(field);
  return typeof value === "string" ? value : undefined;
};

// Read the state and the type of one issue.
// Use the field that is found for the project of this issue. The value and the colors
// must come from the same field. If they come from different fields, no color and no
// filter entry matches the value.
const getStateAndType = (rawIssue: any, settings: Settings): { state?: string; type?: string } => {
  const customFields: Array<any> = rawIssue?.customFields ?? [];
  const result: { state?: string; type?: string } = {};
  const stateField = resolveStateField(customFields, settings);
  if (stateField) {
    result.state = getFieldValueAsString(stateField);
  }
  const typeField = resolveTypeField(customFields, settings);
  if (typeField) {
    result.type = getFieldValueAsString(typeField);
  }
  return result;
};

const getExtraFields = (
  fieldCsv: string | undefined,
  fields: Array<{ name: string; value: any }>,
): Array<CustomField> => {
  const fieldNames = fieldCsv ? fieldCsv.split(",").map((x) => x.trim()) : [];
  const customFields = fieldNames.map((name) => {
    return {
      name,
      value: getCustomFieldValue(name, fields),
    };
  });

  return customFields;
};

// A representative issue ID for each project that the graph contains.
// Use it to read the field values of the project one time.
export type ProjectRepresentatives = Map<string, string>;

// Read the possible values of a field from the bundle of the project.
// Return undefined if the field has no bundle. A field that is not a bundle field,
// for example a text field or a date field, has no values. The user can configure
// such a field by mistake. Do not let this condition stop the load of the graph.
const parseBundleValues = (field: any): FieldInfoField["values"] | undefined => {
  const values = field?.projectCustomField?.bundle?.values;
  if (!Array.isArray(values) || values.length === 0) {
    return undefined;
  }
  return Object.fromEntries(
    values
      .filter((value: any) => typeof value?.name === "string")
      .map((value: any) => [
        value.name.toLowerCase(),
        {
          name: value.name,
          archived: !!value.archived,
          background: value?.color?.background ?? "",
          foreground: value?.color?.foreground ?? "",
        },
      ]),
  );
};

// Store the field information of the project of one issue.
// The raw issue must come from fetchIssueInfo. Only that request reads the bundles.
// Each issue of a project gives the same field information. Thus read it one time.
const registerProjectFieldInfo = (
  fieldInfo: FieldInfo,
  rawIssue: any,
  settings: Settings,
): void => {
  const projectId: string | undefined = rawIssue?.project?.id;
  if (!projectId || projectId in fieldInfo.projects) {
    return;
  }

  const customFields: Array<any> = rawIssue?.customFields ?? [];
  const entry: ProjectFieldInfo = {
    projectId,
    shortName: rawIssue?.project?.shortName,
  };

  const stateField = resolveStateField(customFields, settings);
  const stateValues = stateField ? parseBundleValues(stateField) : undefined;
  if (stateField && stateValues) {
    entry.stateField = { name: stateField.name, values: stateValues };
  }

  const typeField = resolveTypeField(customFields, settings);
  const typeValues = typeField ? parseBundleValues(typeField) : undefined;
  if (typeField && typeValues) {
    entry.typeField = { name: typeField.name, values: typeValues };
  }

  fieldInfo.projects[projectId] = entry;
};

// Read the field information of each project that is not known yet.
// One request for each new project is sufficient. The links request does not read
// bundles, because that makes the response too large.
async function fetchMissingProjectFieldInfo(
  host: HostAPI,
  fieldInfo: FieldInfo,
  projectReps: ProjectRepresentatives,
  settings: Settings,
): Promise<void> {
  const missing = [...projectReps.entries()].filter(
    ([projectId]) => !(projectId in fieldInfo.projects),
  );
  await Promise.all(
    missing.map(async ([projectId, issueId]) => {
      try {
        const rawIssue = await fetchIssueInfo(host, issueId);
        registerProjectFieldInfo(fieldInfo, rawIssue, settings);
      } catch (error) {
        // Continue without the colors of this project. The union gives a fallback.
        console.log(`Failed to read field info for project ${projectId}`, error);
      }
    }),
  );
}

// Add the values of one project to the union of values.
const mergeFieldInto = (
  target: FieldInfoField | undefined,
  source: FieldInfoField,
): FieldInfoField => {
  if (!target) {
    return { name: source.name, values: { ...source.values } };
  }
  const values = { ...target.values };
  for (const [key, valueInfo] of Object.entries(source.values)) {
    if (key in values) {
      // The same value is in more than one project. Keep the first name and colors.
      // Mark the value as archived only if all projects archive it. If one project
      // still uses the value, the menus must show it. If the menus do not show it,
      // the user cannot make the issues of that project visible again.
      values[key] = {
        ...values[key],
        archived: values[key].archived && valueInfo.archived,
      };
    } else {
      values[key] = valueInfo;
    }
  }
  return { name: target.name, values };
};

// Build the union of the values of all projects. The menus use the union.
// Start with the root project. Then use the other projects in a stable order.
// A stable order prevents a change of the names and the colors at each refresh.
const buildUnionFieldInfo = (fieldInfo: FieldInfo, rootProjectId?: string): FieldInfo => {
  const union: FieldInfo = { projects: fieldInfo.projects };
  const otherIds = Object.keys(fieldInfo.projects)
    .filter((id) => id !== rootProjectId)
    .sort();
  const orderedIds =
    rootProjectId && rootProjectId in fieldInfo.projects ? [rootProjectId, ...otherIds] : otherIds;
  for (const id of orderedIds) {
    const project = fieldInfo.projects[id];
    if (project.stateField) {
      union.stateField = mergeFieldInto(union.stateField, project.stateField);
    }
    if (project.typeField) {
      union.typeField = mergeFieldInto(union.typeField, project.typeField);
    }
  }
  return union;
};

// Read the relations of one issue and put them in the issue map.
// Give the issues that the traversal must visit after this issue. The caller
// decides which of them it visits, thus this function starts no other request.
// The parameter depth is the depth of the linked issues, not of this issue.
async function applyIssueLinks(
  host: HostAPI,
  issueID: string,
  depth: number,
  relations: Relations,
  followDirs: FollowDirections,
  settings: Settings,
  issues: { [key: string]: IssueInfo },
  projectReps: ProjectRepresentatives,
): Promise<Array<string>> {
  const links = await fetchIssueLinks(host, issueID);
  const issue = issues[issueID];

  /*
  For a directed relation:

    +--------+                       +--------+
    | source |---------------------->| target |
    +--------+                       +--------+
         <inward name>       <outward name>

  The source ticket relates to the target as: source --"inward name"---> target.
  The target ticket relates to the source as: target --"outward name"--> source.

  Examples:
  Source ---subtask-of--> Target
  Target ---parent-for--> Source

  Source ---depends-on-------> Target
  Target ---is-required-for--> Source

  */
  const followLinks = [...relations.upstream, ...relations.downstream];
  const linksToFollow = links.filter((link: any) => {
    return followLinks.some(
      (relation) =>
        link.direction === relation.direction &&
        link.linkType.name.toLowerCase() === relation.type.toLowerCase(),
    );
  });

  const linksFlat = linksToFollow.flatMap((link: any) =>
    link.issues.map((issue: any) => {
      // Keep one issue for each project. Use it later to read the field values of
      // that project. The links request does not contain these values.
      if (issue?.project?.id && !projectReps.has(issue.project.id)) {
        projectReps.set(issue.project.id, issue.id);
      }
      return {
        id: issue.id,
        idReadable: issue.isDraft ? `Draft ${issue.id}` : issue.idReadable,
        isDraft: issue.isDraft,
        sourceId: issueID,
        summary: issue.summary,
        projectId: issue?.project?.id,
        projectShortName: issue?.project?.shortName,
        ...getStateAndType(issue, settings),
        ...(settings?.sprintsField && {
          sprints: getCustomFieldValue(settings.sprintsField, issue.customFields),
        }),
        ...getAssigneeInfo(issue, settings),
        startDate: getCustomFieldValue(settings?.startDateField, issue.customFields),
        dueDate: getCustomFieldValue(settings?.dueDateField, issue.customFields),
        estimation: getCustomFieldValue(settings?.estimationField, issue.customFields),
        resolved: issue.resolved,
        direction: link.direction,
        linkType: link.linkType.name,
        aggregation: !!link.linkType.aggregation,
        targetToSource: link.linkType.targetToSource,
        sourceToTarget: link.linkType.sourceToTarget,
        relation:
          link.direction == "INWARD" ? link.linkType.targetToSource : link.linkType.sourceToTarget,
        depth: depth,
        extraFields: getExtraFields(settings?.extraCustomFields, issue.customFields),
      };
    }),
  );
  for (const link of linksFlat) {
    const isUpstream = relations.upstream.some(
      (relation) =>
        link.direction === relation.direction &&
        link.linkType.toLowerCase() === relation.type.toLowerCase(),
    );
    const linksList = isUpstream ? issue.upstreamLinks : issue.downstreamLinks;
    const linkExist = linksList.some(
      (x) => link.id === x.targetId && link.direction === x.direction && link.linkType === x.type,
    );
    if (linkExist) {
      continue;
    }
    linksList.push({
      targetId: link.id,
      targetIdReadable: link.idReadable,
      type: link.linkType,
      direction: link.direction,
      targetToSource: link.targetToSource,
      sourceToTarget: link.sourceToTarget,
      aggregation: link.aggregation,
    });
  }

  for (const link of linksFlat) {
    const isUpstream = relations.upstream.some(
      (relation) =>
        link.direction === relation.direction &&
        link.linkType.toLowerCase() === relation.type.toLowerCase(),
    );

    if (!(link.id in issues)) {
      issues[link.id] = {
        id: link.id,
        idReadable: link.isDraft ? `Draft ${link.id}` : link.idReadable,
        isDraft: link.isDraft,
        summary: link.summary,
        projectId: link.projectId,
        projectShortName: link.projectShortName,
        type: link.type,
        state: link.state,
        sprints: link.sprints,
        assignees: link.assignees,
        assigneeKnown: link.assigneeKnown,
        assignee: link.assignee,
        startDate: link.startDate,
        dueDate: link.dueDate,
        estimation: link.estimation,
        resolved: link.resolved,
        depth: link.depth,
        upstreamLinks: [],
        downstreamLinks: [],
        linksKnown: false,
        showUpstream: false,
        showDownstream: false,
        extraFields: link.extraFields,
      };
    }

    // Invert link and inject that in target issue if not already present.
    const mirroredLink: IssueLink = {
      targetId: issue.id,
      targetIdReadable: issue.idReadable,
      type: link.linkType,
      direction:
        link.direction === "BOTH" ? "BOTH" : link.direction === "INWARD" ? "OUTWARD" : "INWARD",
      targetToSource: link.targetToSource,
      sourceToTarget: link.sourceToTarget,
      aggregation: link.aggregation,
    };

    const targetIssue = issues[link.id];
    const mirroredLinksList = isUpstream ? targetIssue.downstreamLinks : targetIssue.upstreamLinks;
    const mirroredLinkExist = mirroredLinksList.some(
      (x) =>
        mirroredLink.targetId === x.targetId &&
        mirroredLink.direction === x.direction &&
        mirroredLink.type === x.type,
    );
    if (!mirroredLinkExist) {
      mirroredLinksList.push(mirroredLink);
    }
  }

  issue.linksKnown = true;
  if (followDirs.includes("upstream")) {
    issue.showUpstream = true;
  }
  if (followDirs.includes("downstream")) {
    issue.showDownstream = true;
  }

  // Give every linked issue in a followed direction. The caller knows which
  // issues it read already, thus this function does not remove them here.
  const nextIds: Array<string> = [];
  if (followDirs.includes("upstream")) {
    nextIds.push(...issue.upstreamLinks.map((link: IssueLink) => link.targetId));
  }
  if (followDirs.includes("downstream")) {
    nextIds.push(...issue.downstreamLinks.map((link: IssueLink) => link.targetId));
  }
  return nextIds;
}

// Read the relations of the graph, one depth level after the other.
//
// The traversal must read the levels in this order. An issue that more than one
// path reaches must get the smallest depth, because the depth decides how much
// of the graph below the issue the traversal reads. A traversal that follows
// each path to its end gives the issue the depth of the path that answers
// first. Thus the result changes with the speed of the network, and a part of
// the graph disappears without a message.
//
// The set fetched holds the issues whose relations the traversal read. Without
// it, a diamond A to B to D and A to C to D reads the relations of D two times.
// The set stops the second request only. The function applyIssueLinks writes
// every relation of every answer, thus a common issue keeps all its relations.
async function fetchDepsLevels(
  host: HostAPI,
  seedIds: Array<string>,
  seedDepth: number,
  maxDepth: number,
  relations: Relations,
  followDirs: FollowDirections,
  settings: Settings,
  issues: { [key: string]: IssueInfo },
  projectReps: ProjectRepresentatives,
): Promise<void> {
  const fetched = new Set<string>();
  let frontier: Array<string> = [...new Set(seedIds)];

  for (let depth = seedDepth + 1; depth <= maxDepth; depth++) {
    const toFetch = frontier.filter((id) => !fetched.has(id) && id in issues);
    if (toFetch.length === 0) {
      break;
    }
    toFetch.forEach((id) => fetched.add(id));

    // Keep each issue independent. If one issue gives an error, for example when
    // the user has no permission to read it, the other issues must continue.
    // The issue keeps linksKnown false. Thus the graph shows it with a dashed
    // border, and the user can load its relations again.
    const results = await Promise.all(
      toFetch.map(async (id: string) => {
        try {
          return await applyIssueLinks(
            host,
            id,
            depth,
            relations,
            followDirs,
            settings,
            issues,
            projectReps,
          );
        } catch (error) {
          console.log(`Failed to fetch the relations of ${id}`, error);
          return [] as Array<string>;
        }
      }),
    );

    frontier = [...new Set(results.flat())].filter((id) => !fetched.has(id));
  }
}

export async function fetchIssueAndInfo(
  host: HostAPI,
  issueId: string,
  settings: Settings,
): Promise<{ issue: IssueInfo; fieldInfo: FieldInfo }> {
  const issueInfo = await fetchIssueInfo(host, issueId);

  const fieldInfo: FieldInfo = { projects: {} };
  registerProjectFieldInfo(fieldInfo, issueInfo, settings);

  const issue: IssueInfo = {
    id: issueInfo.id,
    idReadable: issueInfo.isDraft ? `Draft ${issueInfo.id}` : issueInfo.idReadable,
    isDraft: issueInfo.isDraft,
    summary: issueInfo.summary,
    projectId: issueInfo?.project?.id,
    projectShortName: issueInfo?.project?.shortName,
    ...getStateAndType(issueInfo, settings),
    ...(settings?.sprintsField && {
      sprints: getCustomFieldValue(settings.sprintsField, issueInfo.customFields),
    }),
    ...getAssigneeInfo(issueInfo, settings),
    startDate: getCustomFieldValue(settings?.startDateField, issueInfo.customFields),
    dueDate: getCustomFieldValue(settings?.dueDateField, issueInfo.customFields),
    estimation: getCustomFieldValue(settings?.estimationField, issueInfo.customFields),
    resolved: issueInfo.resolved,
    depth: 0,
    upstreamLinks: [],
    downstreamLinks: [],
    linksKnown: false,
    showDownstream: false,
    showUpstream: false,
    extraFields: getExtraFields(settings?.extraCustomFields, issueInfo.customFields),
  };

  return { issue, fieldInfo: buildUnionFieldInfo(fieldInfo, issue.projectId) };
}

export async function fetchDeps(
  host: HostAPI,
  issue: IssueInfo,
  maxDepth: number,
  relations: Relations,
  followDirs: FollowDirections,
  settings: Settings,
  fieldInfo: FieldInfo,
): Promise<{ issues: { [key: string]: IssueInfo }; fieldInfo: FieldInfo }> {
  let issues = {
    [issue.id]: issue,
  };
  const newFieldInfo: FieldInfo = { projects: { ...fieldInfo.projects } };
  const projectReps: ProjectRepresentatives = new Map();
  await fetchDepsLevels(
    host,
    [issue.id],
    issue.depth,
    maxDepth,
    relations,
    followDirs,
    settings,
    issues,
    projectReps,
  );
  await fetchMissingProjectFieldInfo(host, newFieldInfo, projectReps, settings);

  return { issues, fieldInfo: buildUnionFieldInfo(newFieldInfo, issue.projectId) };
}

// Find the project of the root issue. The root issue has depth 0.
const getRootProjectId = (issues: { [key: string]: IssueInfo }): string | undefined =>
  Object.values(issues).find((issue) => issue.depth === 0)?.projectId;

export async function fetchDepsAndExtend(
  host: HostAPI,
  issueId: string,
  issues: { [key: string]: IssueInfo },
  fieldInfo: FieldInfo,
  maxDepth: number,
  relations: Relations,
  followDirs: FollowDirections,
  settings: Settings,
): Promise<{ issues: { [key: string]: IssueInfo }; fieldInfo: FieldInfo }> {
  if (!(issueId in issues)) {
    console.log(`Failed to fetch issues for ${issueId}: issue unknown`);
    return { issues, fieldInfo };
  }

  const issue = issues[issueId];

  const newIssues = Object.assign({}, issues);
  const newFieldInfo: FieldInfo = { projects: { ...fieldInfo.projects } };
  const projectReps: ProjectRepresentatives = new Map();
  const depsDepth = issue.depth + 1;
  const newMaxDepth = Math.max(maxDepth, depsDepth);
  await fetchDepsLevels(
    host,
    [issueId],
    issue.depth,
    newMaxDepth,
    relations,
    followDirs,
    settings,
    newIssues,
    projectReps,
  );
  // The graph can now contain a new project. Read the field values of that project.
  await fetchMissingProjectFieldInfo(host, newFieldInfo, projectReps, settings);

  return {
    issues: newIssues,
    fieldInfo: buildUnionFieldInfo(newFieldInfo, getRootProjectId(newIssues)),
  };
}
