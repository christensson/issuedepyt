import { GraphContext, GraphLoadSettings } from "../../../@types/graph-context";
import { GraphViewSettings } from "../../../@types/graph-view-settings";
import { host } from "../global/ytApp";
import { parseThemeSetting } from "./theme";

export type MergedGraphContext = {
  graphLoadSettings: GraphLoadSettings;
  graphViewSettings: GraphViewSettings;
};

const mergeLoadSettings = (
  graphContext: GraphContext,
  graphLoadSettings: GraphLoadSettings,
): GraphLoadSettings => {
  if (graphContext.followSettings === undefined) {
    return graphLoadSettings;
  }
  return {
    ...graphLoadSettings,
    followSettings: {
      ...graphLoadSettings.followSettings,
      ...graphContext.followSettings,
    },
  };
};

const mergeViewSettings = (
  graphContext: GraphContext,
  graphViewSettings: GraphViewSettings,
): GraphViewSettings => {
  const theme = parseThemeSetting(graphContext.theme);
  if (
    theme === undefined &&
    graphContext.layoutOptions === undefined &&
    graphContext.nodeLabelOptions === undefined
  ) {
    return graphViewSettings;
  }
  return {
    ...graphViewSettings,
    layoutOptions: {
      ...graphViewSettings.layoutOptions,
      ...graphContext.layoutOptions,
    },
    nodeLabelOptions: {
      ...graphViewSettings.nodeLabelOptions,
      ...graphContext.nodeLabelOptions,
    },
    ...(theme !== undefined ? { theme } : {}),
  };
};

// Apply a stored context to the default settings. A context stored before the
// Theme setting existed keeps the default Auto theme and its saved layout.
export const mergeGraphContext = (
  graphContext: GraphContext | undefined,
  graphLoadSettings: GraphLoadSettings,
  graphViewSettings: GraphViewSettings,
): MergedGraphContext => {
  const context = graphContext ?? {};
  return {
    graphLoadSettings: mergeLoadSettings(context, graphLoadSettings),
    graphViewSettings: mergeViewSettings(context, graphViewSettings),
  };
};

export const storeContext = async (
  issueId: string,
  graphLoadSettings: GraphLoadSettings,
  graphViewSettings: GraphViewSettings,
) => {
  const graphContext: GraphContext = {
    followSettings: graphLoadSettings.followSettings,
    layoutOptions: graphViewSettings.layoutOptions,
    nodeLabelOptions: graphViewSettings.nodeLabelOptions,
    theme: graphViewSettings.theme,
  };
  // Update backend context.
  await host.fetchApp<{ issueId: string }>("backend/storeContext", {
    scope: true,
    method: "POST",
    body: { issueId: issueId, graphContext: graphContext },
  });
};

export const storeContextGraphSettings = async (
  graphLoadSettings: GraphLoadSettings,
  graphViewSettings: GraphViewSettings,
) => {
  const graphContext: GraphContext = {
    followSettings: graphLoadSettings.followSettings,
    layoutOptions: graphViewSettings.layoutOptions,
    nodeLabelOptions: graphViewSettings.nodeLabelOptions,
    theme: graphViewSettings.theme,
  };
  // Update backend context.
  console.log("Store graph context", graphContext);
  const resp = await host.fetchApp<{ success: boolean }>("global-backend/storeGraphContext", {
    scope: false,
    method: "POST",
    body: { graphContext: graphContext },
  });
  console.log("Stored graph context response", resp);
  return resp?.success || false;
};
