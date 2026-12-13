"use client";

import { Redo2, Undo2 } from "lucide-react";
import { ControlGroup, controlItemClass } from "@/components/control-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ICON_CLASS = "size-4";

export function HistoryButtons({
  canUndo,
  canRedo,
  onUndoAction,
  onRedoAction,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndoAction: () => void;
  onRedoAction: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label aria-hidden className="invisible">
        History
      </Label>
      <ControlGroup label="History">
        <button
          type="button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={onUndoAction}
          className={cn(controlItemClass(false), "w-8")}
        >
          <Undo2 className={ICON_CLASS} />
        </button>
        <button
          type="button"
          aria-label="Redo"
          title="Redo (Ctrl+Y)"
          disabled={!canRedo}
          onClick={onRedoAction}
          className={cn(controlItemClass(false), "w-8")}
        >
          <Redo2 className={ICON_CLASS} />
        </button>
      </ControlGroup>
    </div>
  );
}
