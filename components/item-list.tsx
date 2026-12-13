import type { ReactNode } from "react";
import { ContextMenu, type OptionItem } from "@/components/options-menu";
import { cn } from "@/lib/utils";

export type ListItem = { id: string; label: string; badge?: ReactNode };

export function ItemList({
  items,
  selected,
  onSelectAction,
  className,
  renderActionsAction,
  contextMenuItemsAction,
}: {
  items: ListItem[];
  selected: string | null;
  onSelectAction: (id: string) => void;
  className?: string;
  renderActionsAction?: (item: ListItem) => ReactNode;
  // Right-clicking an item opens these options.
  contextMenuItemsAction?: (item: ListItem) => (OptionItem | false | undefined)[];
}) {
  return (
    <ul className={className}>
      {items.map((item) => {
        const active = selected === item.id;
        const row = (
          <>
            <button
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => onSelectAction(item.id)}
              className={cn("flex h-full min-w-0 flex-1 items-center gap-2 px-2 text-left", active && "font-medium")}
            >
              {item.badge}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </button>
            {renderActionsAction?.(item)}
          </>
        );
        return (
          <li key={item.id} className={cn("hover:bg-accent", active && "bg-accent")}>
            {contextMenuItemsAction ? (
              <ContextMenu items={contextMenuItemsAction(item)} className="group flex h-(--ui-row-height) items-center">
                {row}
              </ContextMenu>
            ) : (
              <div className="group flex h-(--ui-row-height) items-center">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
