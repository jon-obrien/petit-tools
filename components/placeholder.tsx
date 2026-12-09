"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useNotify } from "@/components/notify-provider";
import { cn } from "@/lib/utils";

const DEFAULT_REASON = "Not implemented yet";
const TOOLTIP_DELAY_MS = 150;

export function PlaceholderButton({
  reason = DEFAULT_REASON,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & { reason?: string }) {
  const notify = useNotify();

  return (
    <TooltipProvider delay={TOOLTIP_DELAY_MS}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              {...props}
              aria-disabled="true"
              className={cn("aria-disabled:opacity-50", className)}
              onClick={() => notify(reason)}
            />
          }
        />
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function PlaceholderMenuItem({
  reason = DEFAULT_REASON,
  children,
}: {
  reason?: string;
  children: React.ReactNode;
}) {
  const notify = useNotify();

  return (
    <DropdownMenuItem
      aria-disabled="true"
      className="aria-disabled:opacity-50"
      onClick={() => notify(reason)}
    >
      {children}
    </DropdownMenuItem>
  );
}
