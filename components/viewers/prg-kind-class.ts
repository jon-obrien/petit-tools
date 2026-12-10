import type { PrgTokenKind } from "@/lib/viewers/prg-highlight";

// Text colours for each kind of PRG token, shared by the viewer and the editor.
export const PRG_KIND_CLASS: Record<PrgTokenKind, string | undefined> = {
  plain: undefined,
  keyword: "font-semibold text-sky-700 dark:text-sky-400",
  string: "text-emerald-700 dark:text-emerald-400",
  comment: "italic text-muted-foreground",
  label: "text-amber-700 dark:text-amber-400",
  number: "text-violet-700 dark:text-violet-400",
  variable: undefined,
};
