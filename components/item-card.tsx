"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function ItemCard({
  title,
  description,
  badge,
  href,
  actions,
  selection,
}: {
  title: string;
  description?: string;
  badge?: string;
  href?: string;
  actions?: ReactNode;
  selection?: { checked: boolean; onToggleAction: () => void };
}) {
  if (selection) {
    return (
      <label className="block cursor-pointer">
        <Card className={selection.checked ? "ring-2 ring-primary" : undefined}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                aria-label={`Select ${title}`}
                checked={selection.checked}
                onChange={selection.onToggleAction}
                className="size-4 shrink-0 accent-primary"
              />
              <CardTitle className="min-w-0 truncate">{title}</CardTitle>
            </div>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
        </Card>
      </label>
    );
  }
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{title}</CardTitle>
          {badge && <Badge variant="outline">{badge}</Badge>}
        </div>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {(href || actions) && (
        <CardFooter className="flex items-center gap-2">
          {href && (
            <Link href={href} className={buttonVariants({ size: "sm" })}>
              Open
            </Link>
          )}
          {actions}
        </CardFooter>
      )}
    </Card>
  );
}
