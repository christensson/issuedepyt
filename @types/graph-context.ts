import { FollowSettings } from "./follow-settings";
import { LayoutOptions, NodeLabelOptions, ThemeSetting } from "./graph-view-settings";

export type GraphContext = {
  followSettings?: FollowSettings;
  layoutOptions?: LayoutOptions;
  nodeLabelOptions?: NodeLabelOptions;
  // Absent in contexts stored before the Theme setting existed; load as Auto.
  theme?: ThemeSetting;
};

export type GraphLoadSettings = {
  followSettings: FollowSettings;
};

export const defaultGraphLoadSettings: GraphLoadSettings = {
  followSettings: {
    followUpstream: true,
    followDownstream: false,
  },
};
