"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function CollapsibleSection({
  title,
  count,
  children,
  defaultOpen = true,
}: {
  title: string;
  // Left out while the count isn't known yet.
  count?: number;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="space-y-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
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
