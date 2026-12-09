import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DetailRow = [label: string, value: ReactNode];

export function DetailList({ rows, className }: { rows: DetailRow[]; className?: string }) {
  return (
    <dl className={cn("grid h-fit w-56 shrink-0 grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-sm", className)}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
