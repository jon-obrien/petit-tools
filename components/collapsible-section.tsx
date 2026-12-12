"use client";

import { type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useStoredValue } from "@/lib/use-stored-value";
import { cn } from "@/lib/utils";

export function CollapsibleSection({
  title,
  count,
  action,
  children,
  defaultOpen = true,
  storageKey,
}: {
  title: string;
  // Left out while the count isn't known yet.
  count?: number;
  // A control aligned to the right of the heading, such as a Select button.
  action?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  // The open or closed state is kept between visits under this key.
  storageKey: string;
}) {
  const [open, setOpen] = useStoredValue(storageKey, defaultOpen, (raw) => raw === "true");

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 border-b pb-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-2 text-start text-sm font-semibold"
        >
          <ChevronDown className={cn("size-4 shrink-0 transition-transform", !open && "-rotate-90")} />
          <span className="truncate">{title}</span>
          {count !== undefined && <span className="shrink-0 font-normal text-muted-foreground">({count})</span>}
        </button>
        {action}
      </div>
      {open && children}
    </section>
  );
}
