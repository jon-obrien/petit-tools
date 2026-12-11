"use client";

import type { ReactNode } from "react";
import { OPTIONS_PANEL_CLASS } from "@/components/layout/workspace-sizes";
import { useElementWidth } from "@/components/use-element-width";
import { cn } from "@/lib/utils";

// The main view takes the width left beside the options panel, and scrolls on its own. Content that fits
// is centred. A render function receives the main view's width, for layouts that size themselves to it.
// On narrow screens the options panel stacks below.
export function SplitView({ main, side }: { main: ReactNode | ((width: number) => ReactNode); side: ReactNode }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 pr-3 md:flex-row">
      <div ref={ref} className="flex min-h-[50vh] min-w-0 flex-1 overflow-auto md:min-h-0 [scrollbar-gutter:stable]">
        <div className="flex min-h-full min-w-full">
          <div className="m-auto">{typeof main === "function" ? main(width) : main}</div>
        </div>
      </div>
      <div
        className={cn(
          "flex shrink-0 flex-col gap-4 md:min-h-0 md:overflow-y-auto [scrollbar-gutter:stable]",
          OPTIONS_PANEL_CLASS,
        )}
      >
        {side}
      </div>
    </div>
  );
}
