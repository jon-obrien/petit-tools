"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { ControlGroup, controlItemClass } from "@/components/control-group";
import { cn } from "@/lib/utils";

export const ZOOM_STEPS = [1, 2, 3, 4, 6, 8];

export function ZoomControls({ zoom, onChangeAction }: { zoom: number; onChangeAction: (zoom: number) => void }) {
  const index = ZOOM_STEPS.indexOf(zoom);

  return (
    <ControlGroup label="Zoom">
      <button
        type="button"
        aria-label="Zoom out"
        disabled={index <= 0}
        onClick={() => onChangeAction(ZOOM_STEPS[index - 1])}
        className={cn(controlItemClass(false), "w-8")}
      >
        <ZoomOut className="size-4" />
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        disabled={index >= ZOOM_STEPS.length - 1}
        onClick={() => onChangeAction(ZOOM_STEPS[index + 1])}
        className={cn(controlItemClass(false), "w-8")}
      >
        <ZoomIn className="size-4" />
      </button>
    </ControlGroup>
  );
}
