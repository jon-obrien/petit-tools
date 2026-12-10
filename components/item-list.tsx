import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ListItem = { id: string; label: string; badge?: ReactNode };

export function ItemList({
  items,
  selected,
  onSelectAction,
  className,
  renderActionsAction,
}: {
  items: ListItem[];
  selected: string | null;
  onSelectAction: (id: string) => void;
  className?: string;
  renderActionsAction?: (item: ListItem) => ReactNode;
}) {
  return (
    <ul className={className}>
      {items.map((item) => {
        const active = selected === item.id;
        return (
          <li key={item.id} className="group flex items-center">
            <button
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => onSelectAction(item.id)}
              className={cn(
                "flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left hover:bg-accent",
                active && "bg-accent font-medium",
              )}
            >
              {item.badge}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </button>
            {renderActionsAction?.(item)}
          </li>
        );
      })}
    </ul>
  );
}
