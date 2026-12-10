"use client";

import { useEffect, useState, type PointerEvent } from "react";
import { Ellipsis, Pencil, Plus, PanelRightClose, PanelRightOpen, Trash2 } from "lucide-react";
import { CollapsibleSection } from "@/components/collapsible-section";
import { ItemList, type ListItem } from "@/components/item-list";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PTC_TYPES, type PtcType } from "@/lib/ptc/file";
import { cn } from "@/lib/utils";

const MIN_WIDTH = 180;
const DEFAULT_WIDTH = 256;
const MAX_VIEWPORT_FRACTION = 1 / 3;

// Shown on hover, and kept visible for the selected file or while the menu is open.
function FileMenu({
  label,
  selected,
  onRenameAction,
  onDeleteAction,
}: {
  label: string;
  selected: boolean;
  onRenameAction: () => void;
  onDeleteAction: () => void;
}) {
  const [open, setOpen] = useState(false);
  const visible = selected || open;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Options for ${label}`}
            className={cn(
              "transition-opacity focus-visible:opacity-100 group-hover:opacity-100",
              visible ? "opacity-100" : "opacity-0",
            )}
          />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max">
        <DropdownMenuItem onClick={onRenameAction}>
          <Pencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={onDeleteAction}>
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NewFileMenu({ onNewFileAction }: { onNewFileAction: (type: PtcType) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="New file" />}>
        <Plus />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max">
        {PTC_TYPES.map((type) => (
          <DropdownMenuItem key={type} onClick={() => onNewFileAction(type)}>
            New {type}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Rename and delete are only offered when the handlers are given, so sample files stay read-only.
export function FileSidebar({
  files,
  system,
  selected,
  onSelectAction,
  onNewFileAction,
  onRenameAction,
  onDeleteAction,
}: {
  files: ListItem[];
  system: ListItem[];
  selected: string | null;
  onSelectAction: (file: string) => void;
  onNewFileAction?: (type: PtcType) => void;
  onRenameAction?: (file: string) => void;
  onDeleteAction?: (file: string) => void;
}) {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const clampToViewport = () => setWidth((current) => Math.min(current, window.innerWidth * MAX_VIEWPORT_FRACTION));
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, []);

  function startResize(event: PointerEvent) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    setDragging(true);

    const move = (moveEvent: globalThis.PointerEvent) => {
      const max = window.innerWidth * MAX_VIEWPORT_FRACTION;
      const next = startWidth + (moveEvent.clientX - startX);
      setWidth(Math.min(max, Math.max(MIN_WIDTH, next)));
    };
    const stop = () => {
      setDragging(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  if (collapsed) {
    return (
      <aside className="flex w-10 shrink-0 justify-center border-r pt-3">
        <Button variant="ghost" size="icon-sm" aria-label="Show files" onClick={() => setCollapsed(false)}>
          <PanelRightOpen />
        </Button>
      </aside>
    );
  }

  return (
    <aside
      style={{ width }}
      className={cn("relative flex shrink-0 flex-col overflow-y-auto border-r", dragging && "select-none")}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize files panel"
        onPointerDown={startResize}
        onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
        className={cn(
          "absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize hover:bg-ring/30",
          dragging && "bg-ring/30",
        )}
      />
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-medium">Files</h2>
        <div className="flex items-center">
          {onNewFileAction && <NewFileMenu onNewFileAction={onNewFileAction} />}
          <Button variant="ghost" size="icon-sm" aria-label="Hide files" onClick={() => setCollapsed(true)}>
            <PanelRightClose />
          </Button>
        </div>
      </div>
      {files.length === 0 ? (
        <div className="p-4 text-sm text-muted-foreground">No files yet.</div>
      ) : (
        <ItemList
          items={files}
          selected={selected}
          onSelectAction={onSelectAction}
          className="p-2 font-mono text-sm"
          renderActionsAction={
            onRenameAction && onDeleteAction
              ? (item) => (
                  <FileMenu
                    label={item.label}
                    selected={item.id === selected}
                    onRenameAction={() => onRenameAction(item.id)}
                    onDeleteAction={() => onDeleteAction(item.id)}
                  />
                )
              : undefined
          }
        />
      )}
      {system.length > 0 && (
        <div className="p-2 font-mono text-sm">
          <CollapsibleSection title="System" count={system.length}>
            <ItemList items={system} selected={selected} onSelectAction={onSelectAction} />
          </CollapsibleSection>
        </div>
      )}
    </aside>
  );
}
