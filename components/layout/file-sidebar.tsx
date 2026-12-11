"use client";

import { useEffect, useState, type PointerEvent } from "react";
import {
  Copy,
  Download,
  EllipsisVertical,
  FolderPlus,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { CollapsibleSection } from "@/components/collapsible-section";
import { ItemList, type ListItem } from "@/components/item-list";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PTC_TYPES, type PtcType } from "@/lib/ptc/file";
import { cn } from "@/lib/utils";
import {
  FILE_BROWSER_DEFAULT_WIDTH,
  FILE_BROWSER_MAX_VIEWPORT_FRACTION,
  FILE_BROWSER_MIN_WIDTH,
} from "@/components/layout/workspace-sizes";

// Below this width the files panel starts collapsed, so the viewer has the room.
const NARROW_VIEWPORT_PX = 768;

// Shown on hover, and kept visible for the selected file or while the menu is open.
// Rename and delete are only listed when their handlers are given.
function FileMenu({
  label,
  selected,
  onDownloadAction,
  onCopyAction,
  onDuplicateAction,
  onRenameAction,
  onDeleteAction,
}: {
  label: string;
  selected: boolean;
  onDownloadAction: () => void;
  onCopyAction?: () => void;
  onDuplicateAction?: () => void;
  onRenameAction?: () => void;
  onDeleteAction?: () => void;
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
        <EllipsisVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max">
        <DropdownMenuItem onClick={onDownloadAction}>
          <Download />
          Download .PTC
        </DropdownMenuItem>
        {onCopyAction && (
          <DropdownMenuItem onClick={onCopyAction}>
            <FolderPlus />
            Copy to my project
          </DropdownMenuItem>
        )}
        {onDuplicateAction && (
          <DropdownMenuItem onClick={onDuplicateAction}>
            <Copy />
            Duplicate
          </DropdownMenuItem>
        )}
        {onRenameAction && (
          <DropdownMenuItem onClick={onRenameAction}>
            <Pencil />
            Rename
          </DropdownMenuItem>
        )}
        {onDeleteAction && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDeleteAction}>
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NewFileMenu({
  onNewFileAction,
  onImportAction,
}: {
  onNewFileAction: (type: PtcType) => void;
  onImportAction?: () => void;
}) {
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
        {onImportAction && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onImportAction}>
              <Upload />
              Import files…
            </DropdownMenuItem>
          </>
        )}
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
  onImportAction,
  onDownloadAction,
  onCopyAction,
  onDuplicateAction,
  onRenameAction,
  onDeleteAction,
}: {
  files: ListItem[];
  system: ListItem[];
  selected: string | null;
  onSelectAction: (file: string) => void;
  onNewFileAction?: (type: PtcType) => void;
  onImportAction?: () => void;
  onDownloadAction: (file: string) => void;
  onCopyAction?: (file: string) => void;
  onDuplicateAction?: (file: string) => void;
  onRenameAction?: (file: string) => void;
  onDeleteAction?: (file: string) => void;
}) {
  const [width, setWidth] = useState(FILE_BROWSER_DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const clampToViewport = () =>
      setWidth((current) => Math.min(current, window.innerWidth * FILE_BROWSER_MAX_VIEWPORT_FRACTION));
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, []);

  useEffect(() => {
    // The viewport is only known in the browser, so this reads it once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia(`(max-width: ${NARROW_VIEWPORT_PX - 1}px)`).matches) setCollapsed(true);
  }, []);

  function startResize(event: PointerEvent) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    setDragging(true);

    const move = (moveEvent: globalThis.PointerEvent) => {
      const max = window.innerWidth * FILE_BROWSER_MAX_VIEWPORT_FRACTION;
      const next = startWidth + (moveEvent.clientX - startX);
      setWidth(Math.min(max, Math.max(FILE_BROWSER_MIN_WIDTH, next)));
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
      className={cn(
        "relative flex shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r pr-3",
        dragging && "select-none",
      )}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize files panel"
        onPointerDown={startResize}
        onDoubleClick={() => setWidth(FILE_BROWSER_DEFAULT_WIDTH)}
        className={cn(
          "absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize hover:bg-ring/30",
          dragging && "bg-ring/30",
        )}
      />
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-medium">Files</h2>
        <div className="flex items-center">
          {onNewFileAction && <NewFileMenu onNewFileAction={onNewFileAction} onImportAction={onImportAction} />}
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
          renderActionsAction={(item) => (
            <FileMenu
              label={item.label}
              selected={item.id === selected}
              onDownloadAction={() => onDownloadAction(item.id)}
              onCopyAction={onCopyAction && (() => onCopyAction(item.id))}
              onDuplicateAction={onDuplicateAction && (() => onDuplicateAction(item.id))}
              onRenameAction={onRenameAction && (() => onRenameAction(item.id))}
              onDeleteAction={onDeleteAction && (() => onDeleteAction(item.id))}
            />
          )}
        />
      )}
      {system.length > 0 && (
        <div className="p-2 font-mono text-sm">
          <CollapsibleSection title="System" count={system.length}>
            <ItemList
              items={system}
              selected={selected}
              onSelectAction={onSelectAction}
              renderActionsAction={(item) => (
                <FileMenu
                  label={item.label}
                  selected={item.id === selected}
                  onDownloadAction={() => onDownloadAction(item.id)}
                  onCopyAction={onCopyAction && (() => onCopyAction(item.id))}
                />
              )}
            />
          </CollapsibleSection>
        </div>
      )}
    </aside>
  );
}
