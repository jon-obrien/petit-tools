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
}: {
  title: string;
  description?: string;
  badge?: string;
  href?: string;
  actions?: ReactNode;
}) {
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
