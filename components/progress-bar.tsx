"use client";

import { cn } from "@/lib/utils";

const PERCENT = 100;

// A bar for a task of known length. With no value it pulses, for work whose length isn't known yet.
export function ProgressBar({ value, label, className }: { value: number | null; label: string; className?: string }) {
  const known = value !== null;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={PERCENT}
      aria-valuenow={known ? Math.round(value * PERCENT) : undefined}
      className={cn("h-2 w-full overflow-hidden bg-muted", className)}
    >
      <div
        className={cn("h-full bg-primary transition-[width] duration-150", !known && "w-full animate-pulse opacity-40")}
        style={known ? { width: `${Math.min(PERCENT, Math.max(0, value * PERCENT))}%` } : undefined}
      />
    </div>
  );
}
