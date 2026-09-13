import CloseIcon from "@jetbrains/icons/close";
import FilterIcon from "@jetbrains/icons/filter";
import Button from "@jetbrains/ring-ui-built/components/button/button";
import Checkbox from "@jetbrains/ring-ui-built/components/checkbox/checkbox";
import DropdownMenu from "@jetbrains/ring-ui-built/components/dropdown-menu/dropdown-menu";
import React, { useRef, useState } from "react";
import type { FieldInfo, FieldInfoKey } from "../../../@types/field-info";
import type { BundleFilterKey, FilterState } from "../../../@types/filter-state";
import {
  getAssigneeValues,
  hasAssigneeData,
  UNASSIGNED_LABEL,
} from "./assignee-helpers";
import { getUsedValueKeys } from "./field-info-helpers";
import type { IssueInfo } from "./issue-types.ts";
import NestedMenuItem from "./nested-menu-item";

interface FilterDropdownMenuProps {
  fieldInfo: FieldInfo;
  filterState: FilterState;
  setFilterState: (value: FilterState) => void;
  issues: { [key: string]: IssueInfo };
  maxHeight?: number;
}

// The keys of the filter state are the value names in lower case.
// They must agree with the keys in FieldInfoField.values.
export const createFilterState = (
  fieldInfo: FieldInfo,
  issues: { [key: string]: IssueInfo },
): FilterState => {
  const filterState: FilterState = {
    showUnassigned: true,
    showOrphans: false,
    showWhenLinksUnknown: true,
  };
  const fields: Array<BundleFilterKey> = ["type", "state"];
  for (const fieldName of fields) {
    const fieldInfoKey: FieldInfoKey = `${fieldName}Field`;
    filterState[fieldName] = {};
    if (fieldInfoKey in fieldInfo) {
      const values = fieldInfo[fieldInfoKey]?.values || {};
      for (const [valueKey, valueProps] of Object.entries(values)) {
        filterState[fieldName][valueKey] = !valueProps.archived;
      }
    }
  }
  // The assignee field has no bundle. YouTrack gives no list of the users of a
  // project, thus read the users from the issues that the graph loaded.
  filterState.assignee = Object.fromEntries(
    getAssigneeValues(issues).map((ref) => [ref.key, true]),
  );
  return filterState;
};

// Add the new values of the field information to the filter state.
// Keep the selection that the user made for the values that are already known.
// The graph can find a new project at each load. Thus do not build the filter state
// again from the start. If you do, the user loses the selection at each refresh.
export const mergeFilterState = (
  prev: FilterState,
  fieldInfo: FieldInfo,
  issues: { [key: string]: IssueInfo },
): FilterState => {
  const next = createFilterState(fieldInfo, issues);
  const fields: Array<BundleFilterKey> = ["type", "state"];
  for (const fieldName of fields) {
    const prevField = prev?.[fieldName];
    const nextField = next[fieldName];
    if (!prevField || !nextField) {
      continue;
    }
    for (const [valueKey, checked] of Object.entries(prevField)) {
      if (valueKey in nextField) {
        nextField[valueKey] = checked;
      }
    }
  }
  // Keep every user that the filter state already knows, also a user that the graph
  // no longer contains. The users come from the issues, and the set of issues can
  // become smaller. If a key disappeared, a hidden user would become visible again
  // without a request from the user. The menu shows the users of the loaded issues
  // only, thus the list stays short.
  next.assignee = { ...next.assignee, ...(prev.assignee ?? {}) };
  next.showUnassigned = prev.showUnassigned !== false;
  next.showOrphans = prev.showOrphans;
  next.showWhenLinksUnknown = prev.showWhenLinksUnknown;
  return next;
};

const FilterDropdownMenu: React.FunctionComponent<FilterDropdownMenuProps> = ({
  fieldInfo,
  filterState,
  setFilterState,
  issues,
  maxHeight,
}) => {
  const [open, setOpen] = useState<boolean>(false);

  const popupIcon = open ? CloseIcon : FilterIcon;

  const items = [];
  items.push({
    rgItemType: DropdownMenu.ListProps.Type.TITLE,
    label: "Filter on field",
  });
  const fields: Array<BundleFilterKey> = ["type", "state"];
  for (const fieldName of fields) {
    const fieldInfoKey: FieldInfoKey = `${fieldName}Field`;
    if (fieldInfo?.[fieldInfoKey] && filterState?.[fieldName]) {
      const field = fieldInfo[fieldInfoKey];
      // Show the values that the loaded issues use. The union of all projects can
      // contain many values that no issue in the graph has.
      const usedKeys = getUsedValueKeys(issues, fieldName);
      const submenuItems = [];
      const sortedValues = Object.entries(field.values).sort(([, a], [, b]) =>
        a.name.localeCompare(b.name),
      );
      for (const [valueKey, valueProps] of sortedValues) {
        if (valueProps.archived || !usedKeys.has(valueKey)) {
          continue;
        }
        submenuItems.push({
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label={`Show ${valueProps.name}`}
              checked={filterState?.[fieldName][valueKey]}
              onChange={(e: any) => {
                const newState: FilterState = { ...filterState };
                newState[fieldName] = { ...(filterState?.[fieldName] || {}) };
                newState[fieldName][valueKey] = e.target.checked;
                setFilterState(newState);
              }}
            />
          ),
        });
      }
      items.push({
        rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
        template: (
          <button className="nested-menu-button" onClick={(e) => e.stopPropagation()}>
            <NestedMenuItem title={field.name} maxHeight={maxHeight} data={submenuItems} />
          </button>
        ),
      });
    }
  }
  // The assignee has no entry in the field information, thus build this submenu from
  // the loaded issues. Show the menu only when a project uses an assignee field.
  if (hasAssigneeData(issues)) {
    const assigneeItems = [];
    for (const ref of getAssigneeValues(issues)) {
      assigneeItems.push({
        rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
        template: (
          <Checkbox
            label={`Show ${ref.name}`}
            // A user that the filter state does not know yet stays visible. This
            // agrees with an unknown state or type in isValueVisible.
            checked={filterState?.assignee?.[ref.key] ?? true}
            onChange={(e: any) => {
              const newState: FilterState = { ...filterState };
              newState.assignee = { ...(filterState?.assignee || {}) };
              newState.assignee[ref.key] = e.target.checked;
              setFilterState(newState);
            }}
          />
        ),
      });
    }
    assigneeItems.push({
      rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
      template: (
        <Checkbox
          label={`Show ${UNASSIGNED_LABEL}`}
          checked={filterState.showUnassigned !== false}
          onChange={(e: any) => {
            const newState: FilterState = { ...filterState };
            newState.showUnassigned = e.target.checked;
            setFilterState(newState);
          }}
        />
      ),
    });
    items.push({
      rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
      template: (
        <button className="nested-menu-button" onClick={(e) => e.stopPropagation()}>
          <NestedMenuItem title="Assignee" maxHeight={maxHeight} data={assigneeItems} />
        </button>
      ),
    });
  }
  items.push({
    rgItemType: DropdownMenu.ListProps.Type.TITLE,
    label: "Other filters",
  });
  items.push({
    rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
    template: (
      <Checkbox
        label={"Show orphan nodes"}
        checked={filterState.showOrphans}
        onChange={(e: any) => {
          const newState: FilterState = { ...filterState };
          newState.showOrphans = e.target.checked;
          setFilterState(newState);
        }}
      />
    ),
  });
  items.push({
    rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
    template: (
      <Checkbox
        label={"Show nodes with unknown relations"}
        checked={filterState.showWhenLinksUnknown}
        onChange={(e: any) => {
          const newState: FilterState = { ...filterState };
          newState.showWhenLinksUnknown = e.target.checked;
          setFilterState(newState);
        }}
      />
    ),
  });

  return (
    <DropdownMenu
      onShow={() => setOpen(true)}
      onHide={() => setOpen(false)}
      menuProps={{
        closeOnSelect: false,
        maxHeight: maxHeight,
      }}
      anchor={<Button inline icon={popupIcon} />}
      data={items}
    />
  );
};

export default FilterDropdownMenu;
