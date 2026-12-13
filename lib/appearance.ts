export const APPEARANCE_STYLES = ["modern", "petit"] as const;

export type AppearanceStyle = (typeof APPEARANCE_STYLES)[number];

export const APPEARANCE_STYLE_KEY = "petit-tools:style";

export const DEFAULT_APPEARANCE_STYLE: AppearanceStyle = "modern";

export function parseAppearanceStyle(raw: string): AppearanceStyle | undefined {
  return APPEARANCE_STYLES.find((style) => style === raw);
}
