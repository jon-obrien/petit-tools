import { cn } from "@/lib/utils";

export type ListItem = { id: string; label: string };

export function ItemList({
  items,
  selected,
  onSelectAction,
  className,
}: {
  items: ListItem[];
  selected: string | null;
  onSelectAction: (id: string) => void;
  className?: string;
}) {
  return (
    <ul className={className}>
      {items.map((item) => {
        const active = selected === item.id;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => onSelectAction(item.id)}
              className={cn("w-full truncate px-2 py-1 text-left hover:bg-accent", active && "bg-accent font-medium")}
            >
              {item.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
