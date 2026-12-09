"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FileDropzone({
  id,
  accept,
  multiple = false,
  onFilesAction,
  className,
  children,
}: {
  id?: string;
  accept?: string;
  multiple?: boolean;
  onFilesAction: (files: File[]) => void;
  className?: string;
  children: ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function open() {
    inputRef.current?.click();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) onFilesAction(files);
  }

  function handleChange(files: File[]) {
    if (files.length > 0) onFilesAction(files);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={handleKeyDown}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed p-6 text-center transition-colors outline-none hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50",
        dragging && "border-primary bg-accent",
        className,
      )}
    >
      {children}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        tabIndex={-1}
        className="sr-only"
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          handleChange(files);
        }}
      />
    </div>
  );
}
