import type { ReactNode } from "react";

// A fixed-height row above the image in every centred viewer. It stays the same height when
// a viewer has no controls, so the image sits in the same place in each viewer.
export function ViewerToolbar({ children }: { children?: ReactNode }) {
  return <div className="flex h-24 shrink-0 items-start justify-between gap-4">{children}</div>;
}
