"use client";

import { useEffect, useState, type PointerEvent } from "react";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MIN_WIDTH = 180;
const DEFAULT_WIDTH = 256;
const MAX_VIEWPORT_FRACTION = 1 / 3;

export function FileSidebar({ files }: { files: string[] }) {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const clampToViewport = () =>
      setWidth((current) => Math.min(current, window.innerWidth * MAX_VIEWPORT_FRACTION));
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
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Show files"
          onClick={() => setCollapsed(false)}
        >
          <PanelRightOpen />
        </Button>
      </aside>
    );
  }

  return (
    <aside
      style={{ width }}
      className={cn("relative flex shrink-0 flex-col border-r", dragging && "select-none")}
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
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Hide files"
          onClick={() => setCollapsed(true)}
        >
          <PanelRightClose />
        </Button>
      </div>
      {files.length === 0 ? (
        <div className="p-4 text-sm text-muted-foreground">No files yet.</div>
      ) : (
        <ul className="p-2 font-mono text-sm">
          {files.map((file) => (
            <li key={file} className="px-2 py-1">
              {file}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
