import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ControlGroup({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex border bg-background", className)}>
      {children}
    </div>
  );
}

export function controlItemClass(active: boolean) {
  return cn(
    "flex h-(--ui-control-height) items-center justify-center border-l transition-colors first:border-l-0 disabled:pointer-events-none disabled:opacity-40",
    active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
  );
}
