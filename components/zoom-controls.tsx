"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { ControlGroup, controlItemClass } from "@/components/control-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const ZOOM_STEPS = [1, 2, 3, 4, 6, 8, 12];

export function ZoomControls({
  zoom,
  onChangeAction,
  steps = ZOOM_STEPS,
}: {
  zoom: number;
  onChangeAction: (zoom: number) => void;
  steps?: number[];
}) {
  const index = steps.indexOf(zoom);

  return (
    <div className="flex flex-col gap-2">
      <Label>Zoom</Label>
      <ControlGroup label="Zoom">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={index <= 0}
          onClick={() => onChangeAction(steps[index - 1])}
          className={cn(controlItemClass(false), "w-8")}
        >
          <ZoomOut className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={index >= steps.length - 1}
          onClick={() => onChangeAction(steps[index + 1])}
          className={cn(controlItemClass(false), "w-8")}
        >
          <ZoomIn className="size-4" />
        </button>
      </ControlGroup>
    </div>
  );
}
