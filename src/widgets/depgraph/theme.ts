import { useEffect, useState } from "react";
import type { ThemeSetting } from "../../../@types/graph-view-settings";

export type ResolvedTheme = "light" | "dark";

const DARK_CLASS_NAMES = ["ring-ui-theme-dark", "ring-variables_dark-dark"];

export const parseThemeSetting = (value: unknown): ThemeSetting | undefined => {
  if (value === "auto" || value === "light" || value === "dark") {
    return value;
  }
  return undefined;
};

const hasDarkClass = (element: Element | null): boolean => {
  if (element === null) {
    return false;
  }
  return DARK_CLASS_NAMES.some((className) => element.classList.contains(className));
};

const getHostThemeElements = (): HTMLElement[] => {
  const elements: HTMLElement[] = [document.documentElement];
  if (document.body !== null && document.body !== document.documentElement) {
    elements.push(document.body);
  }
  let element: HTMLElement | null = document.getElementById("root");
  while (element !== null) {
    if (!elements.includes(element)) {
      elements.push(element);
    }
    element = element.parentElement;
  }
  return elements;
};

// YouTrack applies its appearance to the widget document with Ring UI's dark
// class and an inline color scheme. There is no public widget theme API.
// Ring UI alerts and dark tooltips also put those classes on their own
// wrappers inside the app, so read only the document and the app's mount
// ancestors. Read the classes and inline style rather than the computed color
// scheme: the widget's own theme override sets color-scheme in its stylesheet.
export const detectHostTheme = (): ResolvedTheme => {
  const elements = getHostThemeElements();
  if (elements.some((element) => hasDarkClass(element))) {
    return "dark";
  }
  if (elements.some((element) => element.style.colorScheme.includes("dark"))) {
    return "dark";
  }
  return "light";
};

export const resolveTheme = (
  setting: ThemeSetting | undefined,
  hostTheme: ResolvedTheme,
): ResolvedTheme => {
  if (setting === "dark" || setting === "light") {
    return setting;
  }
  return hostTheme;
};

export const useHostTheme = (): ResolvedTheme => {
  const [hostTheme, setHostTheme] = useState<ResolvedTheme>(() => detectHostTheme());

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const detected = detectHostTheme();
      setHostTheme((previous) => (previous === detected ? previous : detected));
    };
    const scheduleUpdate = () => {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(update);
    };
    // The host changes the appearance by rewriting classes or inline styles on
    // the document or a wrapper around the app's mount root, without an event
    // to subscribe to.
    const observer = new MutationObserver(scheduleUpdate);
    for (const element of [document.documentElement, document.body]) {
      if (element !== null) {
        observer.observe(element, {
          attributes: true,
          attributeFilter: ["class", "style", "data-theme"],
          subtree: element === document.documentElement,
        });
      }
    }
    update();
    return () => {
      observer.disconnect();
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
    };
  }, []);

  return hostTheme;
};

export const useResolvedTheme = (setting: ThemeSetting | undefined): ResolvedTheme => {
  const hostTheme = useHostTheme();
  const resolvedTheme = resolveTheme(setting, hostTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dep-theme-dark", resolvedTheme === "dark");
    root.classList.toggle("dep-theme-light", resolvedTheme === "light");
  }, [resolvedTheme]);

  return resolvedTheme;
};
