import CloseIcon from "@jetbrains/icons/close";
import MoreOptionsIcon from "@jetbrains/icons/more-options";
import Button from "@jetbrains/ring-ui-built/components/button/button";
import Checkbox from "@jetbrains/ring-ui-built/components/checkbox/checkbox";
import DropdownMenu from "@jetbrains/ring-ui-built/components/dropdown-menu/dropdown-menu";
import Theme from "@jetbrains/ring-ui-built/components/global/theme";
import Input from "@jetbrains/ring-ui-built/components/input/input";
import Radio from "@jetbrains/ring-ui-built/components/radio/radio";
import Tooltip from "@jetbrains/ring-ui-built/components/tooltip/tooltip";
import React, { useRef, useState } from "react";
import type { ThemeSetting } from "../../../@types/graph-view-settings";

interface OptionsDropdownMenuProps {
  maxDepth: number;
  maxNodeWidth: number | undefined;
  useHierarchicalLayout: boolean;
  useAlternateTreeLayout: boolean;
  horizontalEdgeLabels: boolean;
  followUpstream: boolean;
  followDownstream: boolean;
  showNodeLabelAssignee: boolean;
  showNodeLabelFlags: boolean;
  showNodeLabelSummary: boolean;
  showNodeLabelType: boolean;
  theme: ThemeSetting;
  maxHeight?: number;
  setMaxDepth: (value: number) => void;
  setMaxNodeWidth: (value: number) => void;
  setUseHierarchicalLayout: (value: boolean) => void;
  setUseAlternateTreeLayout: (value: boolean) => void;
  setHorizontalEdgeLabels: (value: boolean) => void;
  setFollowUpstream: (value: boolean) => void;
  setFollowDownstream: (value: boolean) => void;
  setShowNodeLabelAssignee: (show: boolean) => void;
  setShowNodeLabelFlags: (show: boolean) => void;
  setShowNodeLabelSummary: (show: boolean) => void;
  setShowNodeLabelType: (show: boolean) => void;
  setTheme: (theme: ThemeSetting) => void;
  onExportData: () => void;
  onSaveContext: () => void;
}

const OptionsDropdownMenu: React.FunctionComponent<OptionsDropdownMenuProps> = ({
  maxDepth,
  maxNodeWidth,
  useHierarchicalLayout,
  useAlternateTreeLayout,
  horizontalEdgeLabels,
  followUpstream,
  followDownstream,
  showNodeLabelAssignee,
  showNodeLabelFlags,
  showNodeLabelSummary,
  showNodeLabelType,
  theme,
  maxHeight,
  setMaxDepth,
  setMaxNodeWidth,
  setUseHierarchicalLayout,
  setUseAlternateTreeLayout,
  setHorizontalEdgeLabels,
  setFollowUpstream,
  setFollowDownstream,
  setShowNodeLabelAssignee,
  setShowNodeLabelFlags,
  setShowNodeLabelSummary,
  setShowNodeLabelType,
  setTheme,
  onExportData,
  onSaveContext,
}) => {
  const [open, setOpen] = useState<boolean>(false);

  const popupIcon = open ? CloseIcon : MoreOptionsIcon;

  return (
    <DropdownMenu
      onShow={() => setOpen(true)}
      onHide={() => setOpen(false)}
      menuProps={{
        closeOnSelect: false,
        maxHeight: maxHeight,
      }}
      anchor={<Button inline icon={popupIcon} />}
      data={[
        {
          rgItemType: DropdownMenu.ListProps.Type.TITLE,
          label: "Theme",
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Radio value={theme} onChange={(value: string) => setTheme(value as ThemeSetting)}>
              <Radio.Item value="auto">Auto (follow YouTrack)</Radio.Item>
              <Radio.Item value="light">Light</Radio.Item>
              <Radio.Item value="dark">Dark</Radio.Item>
            </Radio>
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.TITLE,
          label: "Layout",
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Tree layout"
              checked={useHierarchicalLayout}
              onChange={(e: any) => setUseHierarchicalLayout(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Use alternate tree layout"
              checked={useAlternateTreeLayout}
              onChange={(e: any) => setUseAlternateTreeLayout(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Horizontal edge labels"
              checked={horizontalEdgeLabels}
              onChange={(e: any) => setHorizontalEdgeLabels(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Input
              type="number"
              label="Max depth"
              value={maxDepth}
              onChange={(e: any) => setMaxDepth(Number(e.target.value))}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.TITLE,
          label: "Nodes",
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Show ticket assignee"
              checked={showNodeLabelAssignee}
              onChange={(e: any) => setShowNodeLabelAssignee(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Show ticket flags"
              checked={showNodeLabelFlags}
              onChange={(e: any) => setShowNodeLabelFlags(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Show ticket summary"
              checked={showNodeLabelSummary}
              onChange={(e: any) => setShowNodeLabelSummary(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Show ticket type"
              checked={showNodeLabelType}
              onChange={(e: any) => setShowNodeLabelType(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Input
              type="number"
              label="Max node width"
              value={maxNodeWidth}
              onChange={(e: any) => setMaxNodeWidth(Number(e.target.value))}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.TITLE,
          label: "Follow direction",
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Follow upstream relations"
              checked={followUpstream}
              onChange={(e: any) => setFollowUpstream(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Checkbox
              label="Follow downstream relations"
              checked={followDownstream}
              onChange={(e: any) => setFollowDownstream(e.target.checked)}
            />
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.TITLE,
          label: "Operations",
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Button inline onClick={() => onSaveContext()}>
              Save settings
            </Button>
          ),
        },
        {
          rgItemType: DropdownMenu.ListProps.Type.CUSTOM,
          template: (
            <Button inline onClick={() => onExportData()}>
              Export data as CSV
            </Button>
          ),
        },
      ]}
    />
  );
};

export default OptionsDropdownMenu;
