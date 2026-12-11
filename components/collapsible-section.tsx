"use client";

import { type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useStoredValue } from "@/lib/use-stored-value";
import { cn } from "@/lib/utils";

export function CollapsibleSection({
  title,
  count,
  children,
  defaultOpen = true,
  storageKey,
}: {
  title: string;
  // Left out while the count isn't known yet.
  count?: number;
  children: ReactNode;
  defaultOpen?: boolean;
  // The open or closed state is kept between visits under this key.
  storageKey: string;
}) {
  const [open, setOpen] = useStoredValue(storageKey, defaultOpen, (raw) => raw === "true");

  return (
    <section className="space-y-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 border-b pb-2 text-sm font-semibold"
      >
        <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} />
        {title}
        {count !== undefined && <span className="font-normal text-muted-foreground">({count})</span>}
      </button>
      {open && children}
    </section>
  );
}
