"use client";

import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import {
  Copy,
  Download,
  FolderPlus,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { CollapsibleSection } from "@/components/collapsible-section";
import { OptionsMenu, type OptionItem } from "@/components/options-menu";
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
import { useStoredValue } from "@/lib/use-stored-value";
import { cn } from "@/lib/utils";
import {
  FILE_BROWSER_DEFAULT_WIDTH,
  FILE_BROWSER_MAX_VIEWPORT_FRACTION,
  FILE_BROWSER_MIN_WIDTH,
} from "@/components/layout/workspace-sizes";

// Below this width the files panel starts collapsed, so the viewer has the room.
const NARROW_VIEWPORT_PX = 768;
const WIDTH_STORAGE_KEY = "petit-tools:file-browser-width";
const SYSTEM_SECTION_KEY = "petit-tools:section:file-system";

// The width is only capped by the viewport, which can be narrower than the minimum.
function parseWidth(raw: string) {
  const width = Number(raw);
  return Number.isFinite(width) && width > 0 ? width : undefined;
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
// The same items open from the "..." button and from a right-click on the file.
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
  const [width, setWidth] = useStoredValue(WIDTH_STORAGE_KEY, FILE_BROWSER_DEFAULT_WIDTH, parseWidth);
  const [collapsed, setCollapsed] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const clampToViewport = () => {
      const max = window.innerWidth * FILE_BROWSER_MAX_VIEWPORT_FRACTION;
      if (width > max) setWidth(max);
    };
    clampToViewport();
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, [width, setWidth]);

  useEffect(() => {
    // The viewport is only known in the browser, so this reads it once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia(`(max-width: ${NARROW_VIEWPORT_PX - 1}px)`).matches) setCollapsed(true);
  }, []);

  useEffect(() => {
    if (collapsed) return;
    function onPointerDown(event: globalThis.PointerEvent) {
      if (window.innerWidth >= NARROW_VIEWPORT_PX) return;
      const target = event.target as Element | null;
      // The viewer area is marked with data-editor-area.
      if (target?.closest("[data-editor-area]")) setCollapsed(true);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [collapsed]);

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

  function menuFor(id: string, isSystem: boolean): (OptionItem | false | undefined)[] {
    return [
      { label: "Download .PTC", icon: <Download />, onSelectAction: () => onDownloadAction(id) },
      onCopyAction && { label: "Copy to my project", icon: <FolderPlus />, onSelectAction: () => onCopyAction(id) },
      !isSystem &&
        onDuplicateAction && { label: "Duplicate", icon: <Copy />, onSelectAction: () => onDuplicateAction(id) },
      !isSystem && onRenameAction && { label: "Rename", icon: <Pencil />, onSelectAction: () => onRenameAction(id) },
      !isSystem &&
        onDeleteAction && {
          label: "Delete",
          icon: <Trash2 />,
          onSelectAction: () => onDeleteAction(id),
          destructive: true,
          separatorBefore: true,
        },
    ];
  }

  // `peeking` is the panel shown on hover while collapsed: its toggle pins it open instead of closing it.
  function panel({ className, peeking = false }: { className?: string; peeking?: boolean } = {}): ReactNode {
    return (
      <aside
        style={{ width }}
        className={cn(
          "relative flex shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r scrollbar-none",
          dragging && "select-none",
          className,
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
            {peeking ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Pin files open"
                onClick={() => {
                  setPeeking(false);
                  setCollapsed(false);
                }}
              >
                <PanelRightOpen />
              </Button>
            ) : (
              <Button variant="ghost" size="icon-sm" aria-label="Hide files" onClick={() => setCollapsed(true)}>
                <PanelRightClose />
              </Button>
            )}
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
              <OptionsMenu
                label={item.label}
                selected={item.id === selected}
                revealOnHover
                size="icon-sm"
                items={menuFor(item.id, false)}
              />
            )}
            contextMenuItemsAction={(item) => menuFor(item.id, false)}
          />
        )}
        {system.length > 0 && (
          <div className="p-2 font-mono text-sm">
            <CollapsibleSection title="System" count={system.length} storageKey={SYSTEM_SECTION_KEY}>
              <ItemList
                items={system}
                selected={selected}
                onSelectAction={onSelectAction}
                renderActionsAction={(item) => (
                  <OptionsMenu
                    label={item.label}
                    selected={item.id === selected}
                    revealOnHover
                    size="icon-sm"
                    items={menuFor(item.id, true)}
                  />
                )}
                contextMenuItemsAction={(item) => menuFor(item.id, true)}
              />
            </CollapsibleSection>
          </div>
        )}
      </aside>
    );
  }

  if (collapsed) {
    return (
      <div
        className="relative flex w-10 shrink-0"
        onMouseEnter={() => {
          if (window.innerWidth >= NARROW_VIEWPORT_PX) setPeeking(true);
        }}
        onMouseLeave={() => setPeeking(false)}
      >
        <aside className="flex w-full justify-center border-r pt-3">
          <Button variant="ghost" size="icon-sm" aria-label="Show files" onClick={() => setCollapsed(false)}>
            <PanelRightOpen />
          </Button>
        </aside>
        {peeking && panel({ className: "absolute inset-y-0 left-0 z-30 bg-background shadow-lg", peeking: true })}
      </div>
    );
  }

  return panel();
}
