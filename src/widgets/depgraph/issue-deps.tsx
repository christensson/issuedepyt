import DoubleChevronLeft from "@jetbrains/icons/double-chevron-left";
import DoubleChevronRight from "@jetbrains/icons/double-chevron-right";
import DownloadIcon from "@jetbrains/icons/download";
import ExpandAllIcon from "@jetbrains/icons/expand-all";
import InfoIcon from "@jetbrains/icons/info";
import UpdateIcon from "@jetbrains/icons/update";
import Button from "@jetbrains/ring-ui-built/components/button/button";
import Checkbox from "@jetbrains/ring-ui-built/components/checkbox/checkbox";
import Theme from "@jetbrains/ring-ui-built/components/global/theme";
import Group from "@jetbrains/ring-ui-built/components/group/group";
import Icon from "@jetbrains/ring-ui-built/components/icon/icon";
import type { SelectItem } from "@jetbrains/ring-ui-built/components/select/select";
import Select from "@jetbrains/ring-ui-built/components/select/select";
import Toggle, { Size as ToggleSize } from "@jetbrains/ring-ui-built/components/toggle/toggle";
import Tooltip from "@jetbrains/ring-ui-built/components/tooltip/tooltip";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_FIELD_INFO, type FieldInfo, type FieldInfoKey } from "../../../@types/field-info";
import type { FilterState } from "../../../@types/filter-state";
import type { FollowSettings } from "../../../@types/follow-settings";
import { GraphLoadSettings } from "../../../@types/graph-context";
import type {
  GraphViewSettings,
  HierarchicalDirection,
  ThemeSetting,
} from "../../../@types/graph-view-settings";
import {
  createErrorNote,
  createLoadingNote,
  createSuccessNote,
  NoteProps,
} from "../../../@types/note";
import type { Settings } from "../../../@types/settings";
import { host } from "../global/ytApp";
import { openGraphPage } from "../issuedepyt-page/open-page";
import DepGraph from "./dep-graph";
import DepTimeline from "./dep-timeline";
import DraggableHeightControl from "./draggable-height-control";
import exportData from "./export";
import type { FollowDirection, FollowDirections } from "./fetch-deps";
import { fetchDeps, fetchDepsAndExtend, fetchIssueAndInfo } from "./fetch-deps";
import FilterDropdownMenu, { mergeFilterState } from "./filter-dropdown-menu";
import { storeContextGraphSettings } from "./graph-context-ops";
import IssueInfoCard from "./issue-info-card";
import type { DirectionType, IssueInfo, IssueLink, Relation, Relations } from "./issue-types";
import OptionsDropdownMenu from "./options-dropdown-menu";
import SearchDropdownMenu from "./search-dropdown-menu";
import type { ResolvedTheme } from "./theme";

interface IssueDepsProps {
  issueId: string;
  settings: Settings;
  graphLoadSettings: GraphLoadSettings;
  setGraphLoadSettings: React.Dispatch<React.SetStateAction<GraphLoadSettings>>;
  graphViewSettings: GraphViewSettings;
  setGraphViewSettings: React.Dispatch<React.SetStateAction<GraphViewSettings>>;
  setNote: React.Dispatch<React.SetStateAction<NoteProps | null>>;
  graphHeight: number;
  setGraphHeight: React.Dispatch<React.SetStateAction<number>>;
  isSinglePageApp?: boolean;
  useDynamicGraphHeight?: boolean;
  theme: ResolvedTheme;
}

const DEFAULT_MAX_DEPTH = 6;

const GRAPH_CONTROLS_HEIGHT_MIN_VALUE = 230;

// Must match --estimated-window-overhead in app.css.
const GRAPH_WINDOW_OVERHEAD = 316;
const GRAPH_INITIAL_HEIGHT = 100;
const GRAPH_HEIGHT_MAX = 1400;

const getNumIssues = (issueData: { [key: string]: IssueInfo }): number => {
  return Object.keys(issueData).length;
};

const getMaxDepth = (issueData: { [key: string]: IssueInfo }): number => {
  return Object.values(issueData)
    .map((x) => x.depth)
    .reduce((acc, val) => Math.max(acc, val), 0);
};

const parseRelationList = (relations: string | undefined): Array<Relation> => {
  if (relations === undefined) {
    return [];
  }
  return relations.split(",").map((relation: string) => {
    const [direction, type] = relation.split(":");
    return {
      direction: direction.trim().toUpperCase() as DirectionType,
      type: type.trim(),
    };
  });
};

const getRelations = (settings: Settings): Relations | null => {
  const upstream = parseRelationList(settings?.upstreamRelations);
  const downstream = parseRelationList(settings?.downstreamRelations);
  return { upstream, downstream };
};

const IssueDeps: React.FunctionComponent<IssueDepsProps> = ({
  issueId,
  settings,
  graphLoadSettings,
  setGraphLoadSettings,
  graphViewSettings,
  setGraphViewSettings,
  setNote,
  graphHeight,
  setGraphHeight,
  isSinglePageApp = false,
  useDynamicGraphHeight = false,
  theme,
}) => {
  const tooltipTheme = theme === "dark" ? Theme.DARK : Theme.LIGHT;
  const [relations, setRelations] = useState<Relations>({
    upstream: [],
    downstream: [],
  });
  const [timelineVisible, setTimelineVisible] = useState<boolean>(false);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [highlightedNodes, setHighlightedNodes] = useState<Array<string> | null>(null);
  const [maxDepth, setMaxDepth] = useState<number>(DEFAULT_MAX_DEPTH);
  const [fieldInfo, setFieldInfo] = useState<FieldInfo>(EMPTY_FIELD_INFO);
  const [issueData, setIssueData] = useState<{ [key: string]: IssueInfo }>({});
  const [filterState, setFilterState] = useState<FilterState>({
    showUnassigned: true,
    showOrphans: false,
    showWhenLinksUnknown: true,
  });
  const [graphNodeControlsOpen, setGraphNodeControlsOpen] = useState<boolean>(false);
  const initialLoadDone = useRef<boolean>(false);
  // The number of the last refresh that started. A refresh that is not the last
  // one must not write its result. The user can change the depth or the relations
  // while a refresh runs, and then two refreshes run at the same time. The answers
  // can come in another order than the requests, thus an old answer can replace a
  // new one. React.StrictMode also starts each effect two times in development.
  const refreshRunId = useRef<number>(0);
  const showMenuOnFirstGrow = useRef<boolean>(true);

  // Auto-collapse the floating menu when the graph is shrunk to its smallest size.
  useEffect(() => {
    if (graphHeight < GRAPH_CONTROLS_HEIGHT_MIN_VALUE) {
      setGraphNodeControlsOpen(false);
    }
  }, [graphHeight]);

  const selectNode = (nodeId: string) => {
    setHighlightedNodes(null);
    setSelectedNode(nodeId);
  };

  const activateGraphHeight = (height: number) => {
    if (showMenuOnFirstGrow.current && height > GRAPH_CONTROLS_HEIGHT_MIN_VALUE) {
      showMenuOnFirstGrow.current = false;
      setGraphNodeControlsOpen(true);
    }
    setGraphHeight(height);
    const actualHeight = height + GRAPH_WINDOW_OVERHEAD;
    document.documentElement.style.setProperty("--window-height", `${actualHeight}px`);
  };

  const growGraphHeight = useCallback((neededHeight: number) => {
    const growth = Math.ceil(neededHeight);
    setGraphHeight((prev) => {
      const newHeight = Math.min(prev + growth, GRAPH_HEIGHT_MAX);
      if (newHeight > prev) {
        const actualHeight = newHeight + GRAPH_WINDOW_OVERHEAD;
        document.documentElement.style.setProperty("--window-height", `${actualHeight}px`);
        if (showMenuOnFirstGrow.current && newHeight >= GRAPH_CONTROLS_HEIGHT_MIN_VALUE) {
          showMenuOnFirstGrow.current = false;
          setGraphNodeControlsOpen(true);
        }
        return newHeight;
      }
      return prev;
    });
  }, []);

  const getFollowDirections = (followSettings: FollowSettings): FollowDirections => {
    const followDirs: FollowDirections = [];
    if (followSettings.followUpstream) {
      followDirs.push("upstream");
    }
    if (followSettings.followDownstream) {
      followDirs.push("downstream");
    }
    return followDirs;
  };

  const refreshData = useCallback(async () => {
    const followDirs: FollowDirections = getFollowDirections(graphLoadSettings.followSettings);
    if (
      followDirs.length === 0 ||
      (relations.upstream.length === 0 && relations.downstream.length === 0)
    ) {
      console.log(`Not fetching deps for root ${issueId}, no directions or relations yet...`);
      return;
    }
    setNote(createLoadingNote("Loading dependencies..."));
    console.log(`Fetching deps for root ${issueId}...`);

    refreshRunId.current += 1;
    const runId = refreshRunId.current;
    const isCurrentRun = () => runId === refreshRunId.current;

    try {
      const { issue: issueInfo, fieldInfo: rootFieldInfo } = await fetchIssueAndInfo(
        host,
        issueId,
        settings,
      );
      // Use the field information of all projects in the graph, not only of the root
      // project. The filter hides an issue if the filter has no entry for its state.
      const { issues, fieldInfo: fieldInfoData } = await fetchDeps(
        host,
        issueInfo,
        maxDepth,
        relations,
        followDirs,
        settings,
        rootFieldInfo,
      );
      if (!isCurrentRun()) {
        console.log(`Discarding the result of refresh ${runId}, a newer one started`);
        return;
      }
      setFilterState((prev) => mergeFilterState(prev, fieldInfoData, issues));
      setFieldInfo(fieldInfoData);
      if (useDynamicGraphHeight && !initialLoadDone.current) {
        activateGraphHeight(GRAPH_INITIAL_HEIGHT);
      }
      initialLoadDone.current = true;
      console.log("Fetched issues from root:", issues);
      // Preserve user-toggled showUpstream/showDownstream from previous data.
      setIssueData((prevIssueData) => {
        for (const id of Object.keys(issues)) {
          if (id in prevIssueData) {
            issues[id].showUpstream = prevIssueData[id].showUpstream;
            issues[id].showDownstream = prevIssueData[id].showDownstream;
          }
        }
        return issues;
      });
      // Remove highlight.
      setHighlightedNodes(null);
      // Set selected node to the root issue if none selected already.
      setSelectedNode((oldId) => (oldId === null ? issueInfo.id : oldId));

      setNote(null);
    } catch (error) {
      // Always remove the loading note. If the note stays, the widget looks stopped.
      console.log(`Failed to fetch deps for root ${issueId}`, error);
      if (isCurrentRun()) {
        setNote(createErrorNote("Failed to load dependencies."));
      }
    }
  }, [host, issueId, maxDepth, relations, settings, graphLoadSettings, useDynamicGraphHeight]);

  const loadIssueDeps = useCallback(
    async (issueId: string, direction: FollowDirection | null = null) => {
      console.log(`Fetching deps for ${issueId}...`);
      setNote(createLoadingNote("Loading dependencies..."));
      const followDirs: FollowDirections = getFollowDirections(graphLoadSettings.followSettings);
      try {
        // The new issues can belong to a project that the graph did not contain.
        // Thus take the new field information and add its values to the filter.
        const { issues, fieldInfo: newFieldInfo } = await fetchDepsAndExtend(
          host,
          issueId,
          issueData,
          fieldInfo,
          maxDepth,
          relations,
          followDirs,
          settings,
        );
        setFieldInfo(newFieldInfo);
        setFilterState((prev) => mergeFilterState(prev, newFieldInfo, issues));
        setIssueData(issues);
        setNote(null);
      } catch (error) {
        // Always remove the loading note. If the note stays, the widget looks stopped.
        console.log(`Failed to fetch deps for ${issueId}`, error);
        setNote(createErrorNote("Failed to load dependencies."));
      }
    },
    [host, issueData, fieldInfo, maxDepth, relations, settings, graphLoadSettings],
  );

  const isSelectedNodeAnIssue = (
    nodeId: string | null,
    issueData: { [key: string]: IssueInfo },
  ): boolean => {
    if (nodeId === null) {
      return false;
    }
    return nodeId in issueData;
  };

  const openNode = useCallback(
    (nodeId: string) => {
      if (isSelectedNodeAnIssue(nodeId, issueData)) {
        console.log(`Opening issue ${nodeId}...`);
        open(`/issue/${nodeId}`);
      }
    },
    [issueData],
  );

  useEffect(() => {
    if (settings?.maxRecursionDepth !== undefined) {
      setMaxDepth(settings.maxRecursionDepth);
    }

    const newRelations = getRelations(settings);
    if (newRelations) {
      setRelations(newRelations);
    }
  }, [settings]);

  useEffect(() => {
    refreshData();
  }, [host, issueId, maxDepth, relations]);

  const treeDirectionSelectItems: Array<SelectItem<{ key: HierarchicalDirection }>> = [
    {
      key: "TB",
      label: "Top down direction",
    },
    {
      key: "BT",
      label: "Bottom up direction",
    },
    {
      key: "LR",
      label: "Left to right direction",
    },
    {
      key: "RL",
      label: "Right to left direction",
    },
  ];

  return (
    <div>
      {Object.keys(issueData).length === 0 && (
        // Reserve space on initial load since note is shown absolute at top.
        <div style={{ height: "80px" }} />
      )}
      <div className="dep-toolbar">
        {selectedNode !== null && selectedNode in issueData && (
          <Group>
            <Button href={`/issue/${selectedNode}`}>
              Open {issueData[selectedNode].idReadable}
            </Button>
            <span className="extra-margin-left">
              <Group>
                <Checkbox
                  label="Show upstream"
                  checked={issueData[selectedNode].showUpstream}
                  onChange={(e: any) =>
                    setIssueData((issues) => {
                      if (selectedNode in issues) {
                        const updatedIssues = { ...issues };
                        updatedIssues[selectedNode] = {
                          ...updatedIssues[selectedNode],
                          showUpstream: e.target.checked,
                        };
                        return updatedIssues;
                      }
                      return issues;
                    })
                  }
                />
                <Checkbox
                  label="Show downstream"
                  checked={issueData[selectedNode].showDownstream}
                  onChange={(e: any) =>
                    setIssueData((issues) => {
                      if (selectedNode in issues) {
                        const updatedIssues = { ...issues };
                        updatedIssues[selectedNode] = {
                          ...updatedIssues[selectedNode],
                          showDownstream: e.target.checked,
                        };
                        return updatedIssues;
                      }
                      return issues;
                    })
                  }
                />
              </Group>
            </span>
            {!issueData[selectedNode].linksKnown && (
              <span className="extra-margin-left">
                <Group>
                  <Button onClick={() => loadIssueDeps(selectedNode)} icon={DownloadIcon}>
                    Load relations
                  </Button>
                </Group>
              </span>
            )}
          </Group>
        )}
        <span className="dep-toolbar-right">
          <Group>
            <Tooltip
              title={
                !(settings?.dueDateField || settings?.sprintsField)
                  ? "No due date or sprints field configured for project!"
                  : undefined
              }
              theme={tooltipTheme}
            >
              <Toggle
                size={ToggleSize.Size14}
                checked={timelineVisible}
                onChange={(e: any) => setTimelineVisible(e.target.checked)}
                disabled={!(settings?.dueDateField || settings?.sprintsField)}
              >
                Show timeline
              </Toggle>
            </Tooltip>
            <span className="extra-margin-left">
              <Tooltip
                title={`Graph with ${getNumIssues(issueData)} nodes and a depth of ${getMaxDepth(
                  issueData,
                )}.`}
                theme={tooltipTheme}
              >
                <Icon glyph={InfoIcon} />
              </Tooltip>
            </span>
            <Tooltip title="Reload data" theme={tooltipTheme}>
              <Button onClick={refreshData} icon={UpdateIcon} />
            </Tooltip>
            <SearchDropdownMenu
              fieldInfo={fieldInfo}
              issueData={issueData}
              settings={settings}
              setHighlightedNodes={setHighlightedNodes}
              maxHeight={graphHeight}
            />
            <FilterDropdownMenu
              fieldInfo={fieldInfo}
              filterState={filterState}
              setFilterState={setFilterState}
              issues={issueData}
              maxHeight={graphHeight}
            />
            {!isSinglePageApp && (
              <Tooltip title="Open graph in full-screen page..." theme={tooltipTheme}>
                <Button
                  onClick={() => openGraphPage(issueId, graphLoadSettings, graphViewSettings)}
                  icon={ExpandAllIcon}
                />
              </Tooltip>
            )}
            <OptionsDropdownMenu
              maxDepth={maxDepth}
              maxNodeWidth={graphViewSettings.layoutOptions.maxNodeWidth}
              useHierarchicalLayout={graphViewSettings.layoutOptions.hierarchical}
              useAlternateTreeLayout={graphViewSettings.layoutOptions.alternateTreeLayout}
              horizontalEdgeLabels={graphViewSettings.layoutOptions.horizontalEdgeLabels}
              followUpstream={graphLoadSettings.followSettings.followUpstream}
              followDownstream={graphLoadSettings.followSettings.followDownstream}
              showNodeLabelAssignee={graphViewSettings.nodeLabelOptions.showAssignee}
              showNodeLabelFlags={graphViewSettings.nodeLabelOptions.showFlags}
              showNodeLabelSummary={graphViewSettings.nodeLabelOptions.showSummary}
              showNodeLabelType={graphViewSettings.nodeLabelOptions.showType}
              setMaxDepth={setMaxDepth}
              setMaxNodeWidth={(maxNodeWidth: number) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  layoutOptions: { ...prev.layoutOptions, maxNodeWidth },
                }))
              }
              maxHeight={graphHeight}
              setUseHierarchicalLayout={(hierarchical: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  layoutOptions: { ...prev.layoutOptions, hierarchical },
                }))
              }
              setUseAlternateTreeLayout={(alternateTreeLayout: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  layoutOptions: { ...prev.layoutOptions, alternateTreeLayout },
                }))
              }
              setHorizontalEdgeLabels={(horizontalEdgeLabels: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  layoutOptions: { ...prev.layoutOptions, horizontalEdgeLabels },
                }))
              }
              setFollowUpstream={(followUpstream: boolean) =>
                setGraphLoadSettings((prev) => ({
                  ...prev,
                  followSettings: { ...prev.followSettings, followUpstream },
                }))
              }
              setFollowDownstream={(followDownstream: boolean) =>
                setGraphLoadSettings((prev) => ({
                  ...prev,
                  followSettings: { ...prev.followSettings, followDownstream },
                }))
              }
              setShowNodeLabelAssignee={(show: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  nodeLabelOptions: { ...prev.nodeLabelOptions, showAssignee: show },
                }))
              }
              setShowNodeLabelFlags={(show: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  nodeLabelOptions: { ...prev.nodeLabelOptions, showFlags: show },
                }))
              }
              setShowNodeLabelSummary={(show: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  nodeLabelOptions: { ...prev.nodeLabelOptions, showSummary: show },
                }))
              }
              setShowNodeLabelType={(show: boolean) =>
                setGraphViewSettings((prev) => ({
                  ...prev,
                  nodeLabelOptions: { ...prev.nodeLabelOptions, showType: show },
                }))
              }
              theme={graphViewSettings.theme}
              setTheme={(newTheme: ThemeSetting) =>
                setGraphViewSettings((prev) => ({ ...prev, theme: newTheme }))
              }
              onExportData={() => exportData(issueId, issueData)}
              onSaveContext={async () => {
                const success = await storeContextGraphSettings(
                  graphLoadSettings,
                  graphViewSettings,
                );
                if (success) {
                  setNote(createSuccessNote("Settings saved!", 5000));
                } else {
                  setNote(createErrorNote("Failed to save settings."));
                }
              }}
            />
          </Group>
        </span>
      </div>
      {timelineVisible && Object.keys(issueData).length > 0 && (
        <DepTimeline
          issues={issueData}
          selectedIssueId={selectedNode}
          fieldInfo={fieldInfo}
          filterState={filterState}
          setSelectedNode={selectNode}
          onOpenNode={openNode}
          theme={theme}
        />
      )}
      {Object.keys(issueData).length > 0 && (
        <DepGraph
          issues={issueData}
          selectedIssueId={selectedNode}
          highlightedIssueIds={highlightedNodes}
          fieldInfo={fieldInfo}
          filterState={filterState}
          graphViewSettings={graphViewSettings}
          height={graphHeight}
          setSelectedNode={selectNode}
          onOpenNode={openNode}
          onRequestGrow={!isSinglePageApp ? growGraphHeight : undefined}
          theme={theme}
        >
          <div className={"dep-graph-node-controls"}>
            {graphNodeControlsOpen && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.layoutOptions.hierarchical}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      layoutOptions: { ...prev.layoutOptions, hierarchical: e.target.checked },
                    }))
                  }
                >
                  Tree layout
                </Toggle>
                {graphViewSettings.layoutOptions.hierarchical && (
                  <Toggle
                    size={ToggleSize.Size14}
                    checked={graphViewSettings.layoutOptions.alternateTreeLayout}
                    onChange={(e: any) =>
                      setGraphViewSettings((prev) => ({
                        ...prev,
                        layoutOptions: {
                          ...prev.layoutOptions,
                          alternateTreeLayout: e.target.checked,
                        },
                      }))
                    }
                  >
                    Alternate tree layout
                  </Toggle>
                )}
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.layoutOptions.horizontalEdgeLabels}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      layoutOptions: {
                        ...prev.layoutOptions,
                        horizontalEdgeLabels: e.target.checked,
                      },
                    }))
                  }
                >
                  Horizontal edge labels
                </Toggle>
                {graphViewSettings.layoutOptions.hierarchical && (
                  <Select
                    data={treeDirectionSelectItems}
                    selected={treeDirectionSelectItems.find(
                      (item) => item.key === graphViewSettings.layoutOptions.hierarchicalDirection,
                    )}
                    onSelect={(selected: SelectItem<{ key: HierarchicalDirection }> | null) => {
                      if (!selected) return;
                      setGraphViewSettings((prev) => ({
                        ...prev,
                        layoutOptions: {
                          ...prev.layoutOptions,
                          hierarchicalDirection: selected.key,
                        },
                      }));
                    }}
                    type={Select.Type.INLINE}
                  />
                )}
                <Toggle
                  size={ToggleSize.Size14}
                  checked={
                    !graphViewSettings.nodeLabelOptions.showType &&
                    !graphViewSettings.nodeLabelOptions.showSummary &&
                    !graphViewSettings.nodeLabelOptions.showFlags &&
                    !graphViewSettings.nodeLabelOptions.showAssignee
                  }
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      nodeLabelOptions: {
                        ...prev.nodeLabelOptions,
                        showType: !e.target.checked,
                        showSummary: !e.target.checked,
                        showFlags: !e.target.checked,
                        showAssignee: !e.target.checked,
                      },
                    }))
                  }
                >
                  Only ticket ID
                </Toggle>
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.nodeLabelOptions.showType}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      nodeLabelOptions: { ...prev.nodeLabelOptions, showType: e.target.checked },
                    }))
                  }
                >
                  Ticket types
                </Toggle>
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.nodeLabelOptions.showSummary}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      nodeLabelOptions: { ...prev.nodeLabelOptions, showSummary: e.target.checked },
                    }))
                  }
                >
                  Ticket summary
                </Toggle>
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.nodeLabelOptions.showAssignee}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      nodeLabelOptions: {
                        ...prev.nodeLabelOptions,
                        showAssignee: e.target.checked,
                      },
                    }))
                  }
                >
                  Ticket assignee
                </Toggle>
                <Toggle
                  size={ToggleSize.Size14}
                  checked={graphViewSettings.nodeLabelOptions.showFlags}
                  onChange={(e: any) =>
                    setGraphViewSettings((prev) => ({
                      ...prev,
                      nodeLabelOptions: { ...prev.nodeLabelOptions, showFlags: e.target.checked },
                    }))
                  }
                >
                  Ticket attributes
                </Toggle>
              </div>
            )}
            <div style={{ marginLeft: "auto" }}>
              <Tooltip
                title={graphNodeControlsOpen ? undefined : "Expand graph controls"}
                theme={tooltipTheme}
              >
                <Button
                  inline
                  onClick={() => {
                    if (!graphNodeControlsOpen && graphHeight < GRAPH_CONTROLS_HEIGHT_MIN_VALUE) {
                      activateGraphHeight(GRAPH_CONTROLS_HEIGHT_MIN_VALUE);
                    }
                    setGraphNodeControlsOpen((prev) => !prev);
                  }}
                  iconRight={graphNodeControlsOpen ? DoubleChevronRight : DoubleChevronLeft}
                  ghost
                >
                  {graphNodeControlsOpen && "Collapse"}
                </Button>
              </Tooltip>
            </div>
          </div>
          {!isSinglePageApp && (
            <div className={"dep-graph-height-control"}>
              <DraggableHeightControl
                minValue={GRAPH_INITIAL_HEIGHT}
                maxValue={GRAPH_HEIGHT_MAX}
                value={graphHeight}
                onChange={activateGraphHeight}
              />
            </div>
          )}
        </DepGraph>
      )}
      {selectedNode !== null && isSelectedNodeAnIssue(selectedNode, issueData) && (
        <IssueInfoCard issue={issueData[selectedNode]} />
      )}
    </div>
  );
};

export default IssueDeps;
