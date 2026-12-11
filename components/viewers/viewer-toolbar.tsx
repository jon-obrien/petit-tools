"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

// The spots in a file's header where its viewer or editor puts its controls and its status text.
export const ViewerSlotsContext = createContext<{ controls: HTMLElement | null; status: HTMLElement | null }>({
  controls: null,
  status: null,
});

// Controls for a viewer or editor. Inside a file they sit in the file-name row, so the image gets the
// full height. Elsewhere they keep a fixed-height row above the content.
export function ViewerToolbar({ children }: { children?: ReactNode }) {
  const { controls } = useContext(ViewerSlotsContext);
  if (controls) {
    return createPortal(<div className="flex flex-wrap items-start justify-end gap-6">{children}</div>, controls);
  }
  return <div className="flex h-24 shrink-0 items-start justify-between gap-6">{children}</div>;
}

// Status text, such as a save state. Inside a file it sits beside the file name.
export function ViewerStatus({ children }: { children: ReactNode }) {
  const { status } = useContext(ViewerSlotsContext);
  const text = (
    <span role="status" className="text-xs text-muted-foreground">
      {children}
    </span>
  );
  return status ? createPortal(text, status) : text;
}
