"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// A main action with a dropdown attached to its right edge. The dropdown shows an arrow,
// with menuLabel in front of it when one is given.
export function SplitButton({
  children,
  menu,
  menuLabel,
  menuAriaLabel = "More options",
  onClickAction,
  disabled,
  menuDisabled = disabled,
  size = "default",
  variant = "default",
}: {
  children: ReactNode;
  menu: ReactNode;
  menuLabel?: string;
  menuAriaLabel?: string;
  onClickAction: () => void;
  disabled?: boolean;
  menuDisabled?: boolean;
  size?: "default" | "sm";
  variant?: "default" | "outline";
}) {
  const separator = variant === "default" ? "border-l border-primary-foreground/20" : "";

  return (
    <div className="flex">
      <Button size={size} variant={variant} className="rounded-r-none" disabled={disabled} onClick={onClickAction}>
        {children}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size={menuLabel ? size : "icon-sm"}
              variant={variant}
              className={cn("rounded-l-none", separator, variant === "outline" && "-ml-px")}
              disabled={menuDisabled}
              aria-label={menuLabel ? `Choose ${menuLabel} format` : menuAriaLabel}
            />
          }
        >
          {menuLabel}
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-max">
          {menu}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
