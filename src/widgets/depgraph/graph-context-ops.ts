import { GraphContext, GraphLoadSettings } from "../../../@types/graph-context";
import { GraphViewSettings } from "../../../@types/graph-view-settings";
import { host } from "../global/ytApp";
import { parseThemeSetting } from "./theme";

// Merge stored context into the current settings so a choice made while the
// context request is in flight is kept. A context stored before the Theme
// setting existed keeps the current theme (Auto by default) and its layout.
export const mergeGraphLoadSettings = (
  graphContext: GraphContext | undefined,
  graphLoadSettings: GraphLoadSettings,
): GraphLoadSettings => {
  const context = graphContext ?? {};
  if (context.followSettings === undefined) {
    return graphLoadSettings;
  }
  return {
    ...graphLoadSettings,
    followSettings: {
      ...graphLoadSettings.followSettings,
      ...context.followSettings,
    },
  };
};

export const mergeGraphViewSettings = (
  graphContext: GraphContext | undefined,
  graphViewSettings: GraphViewSettings,
): GraphViewSettings => {
  const context = graphContext ?? {};
  const theme = parseThemeSetting(context.theme);
  if (
    theme === undefined &&
    context.layoutOptions === undefined &&
    context.nodeLabelOptions === undefined
  ) {
    return graphViewSettings;
  }
  return {
    ...graphViewSettings,
    layoutOptions: {
      ...graphViewSettings.layoutOptions,
      ...context.layoutOptions,
    },
    nodeLabelOptions: {
      ...graphViewSettings.nodeLabelOptions,
      ...context.nodeLabelOptions,
    },
    ...(theme !== undefined ? { theme } : {}),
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
