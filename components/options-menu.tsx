"use client";

import { Fragment, useState, type ReactNode } from "react";
import { EllipsisVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type OptionItem = {
  label: string;
  icon?: ReactNode;
  onSelectAction: () => void;
  destructive?: boolean;
  // Draws a divider above this item.
  separatorBefore?: boolean;
};

function OptionItems({ items }: { items: (OptionItem | false | undefined)[] }) {
  return (
    <DropdownMenuContent align="end" className="w-max">
      {items
        .filter((item): item is OptionItem => Boolean(item))
        .map((item) => (
          <Fragment key={item.label}>
            {item.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem variant={item.destructive ? "destructive" : "default"} onClick={item.onSelectAction}>
              {item.icon}
              {item.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
    </DropdownMenuContent>
  );
}

// The "..." menu on a card, row or file. With `revealOnHover`, the button stays hidden until the row is
// hovered, focused, selected or open, so long lists stay quiet. `label` names the item for screen readers.
export function OptionsMenu({
  label,
  items,
  size = "icon-xs",
  revealOnHover = false,
  selected = false,
  className,
}: {
  label: string;
  items: (OptionItem | false | undefined)[];
  size?: "icon-xs" | "icon-sm";
  revealOnHover?: boolean;
  selected?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const visible = !revealOnHover || selected || open;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={size}
            aria-label={`Options for ${label}`}
            className={cn(
              "transition-opacity",
              revealOnHover && "focus-visible:opacity-100 group-hover:opacity-100",
              visible ? "opacity-100" : "opacity-0",
              className,
            )}
          />
        }
      >
        <EllipsisVertical />
      </DropdownMenuTrigger>
      <OptionItems items={items} />
    </DropdownMenu>
  );
}

// Wraps a card or row. Right-clicking it opens the same items as its "..." menu, at the cursor.
export function ContextMenu({
  items,
  children,
  className,
}: {
  items: (OptionItem | false | undefined)[];
  children: ReactNode;
  className?: string;
}) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  // A new right-click remounts the menu, so it opens at the new spot instead of staying where it was.
  const [session, setSession] = useState(0);

  return (
    <div
      className={className}
      onContextMenu={(event) => {
        event.preventDefault();
        setSession((value) => value + 1);
        setPoint({ x: event.clientX, y: event.clientY });
      }}
    >
      {children}
      <DropdownMenu key={session} open={point !== null} onOpenChange={(open) => !open && setPoint(null)}>
        <DropdownMenuTrigger
          nativeButton={false}
          render={<span aria-hidden className="fixed size-0" style={{ left: point?.x ?? 0, top: point?.y ?? 0 }} />}
        />
        <OptionItems items={items} />
      </DropdownMenu>
    </div>
  );
}
