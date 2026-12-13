"use client";

import { useEffect, type ReactNode } from "react";
import {
  APPEARANCE_STYLE_KEY,
  DEFAULT_APPEARANCE_STYLE,
  parseAppearanceStyle,
  type AppearanceStyle,
} from "@/lib/appearance";
import { useStoredValue } from "@/lib/use-stored-value";

// The style is kept on <html> as data-style, so CSS can switch styles without touching components.
export function useAppearanceStyle(): [AppearanceStyle, (style: AppearanceStyle) => void] {
  return useStoredValue(APPEARANCE_STYLE_KEY, DEFAULT_APPEARANCE_STYLE, parseAppearanceStyle);
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [style] = useAppearanceStyle();

  useEffect(() => {
    document.documentElement.dataset.style = style;
  }, [style]);

  return children;
}
