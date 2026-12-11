"use client";

import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Undo"
        title="Undo (Ctrl+Z)"
        disabled={!canUndo}
        onClick={onUndoAction}
      >
        <Undo2 className={ICON_CLASS} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Redo"
        title="Redo (Ctrl+Y)"
        disabled={!canRedo}
        onClick={onRedoAction}
      >
        <Redo2 className={ICON_CLASS} />
      </Button>
    </div>
  );
}
