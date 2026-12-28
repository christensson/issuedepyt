export type NodeLabelOptions = {
  showSummary: boolean;
  showFlags: boolean;
  showType: boolean;
  showAssignee: boolean;
};

export type HierarchicalDirection = "TB" | "LR" | "BT" | "RL";

export type LayoutOptions = {
  hierarchical: boolean;
  alternateTreeLayout: boolean;
  hierarchicalDirection: HierarchicalDirection;
  horizontalEdgeLabels: boolean;
  maxNodeWidth: number;
};

export type ThemeSetting = "auto" | "light" | "dark";

export type GraphViewSettings = {
  layoutOptions: LayoutOptions;
  nodeLabelOptions: NodeLabelOptions;
  theme: ThemeSetting;
};

export const defaultGraphViewSettings: GraphViewSettings = {
  layoutOptions: {
    hierarchical: true,
    hierarchicalDirection: "TB",
    alternateTreeLayout: false,
    horizontalEdgeLabels: true,
    maxNodeWidth: 200,
  },
  nodeLabelOptions: {
    showSummary: true,
    showFlags: true,
    showType: true,
    // The assignee line is off by default. An existing user keeps the node size that
    // the user knows.
    showAssignee: false,
  },
  theme: "auto",
};
