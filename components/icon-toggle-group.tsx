import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type IconToggleOption<T extends string> = {
  value: T;
  label: string;
  icon: LucideIcon;
};

export function IconToggleGroup<T extends string>({
  label,
  options,
  value,
  onChangeAction,
  className,
}: {
  label: string;
  options: IconToggleOption<T>[];
  value: T;
  onChangeAction: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex border bg-background", className)}>
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            title={option.label}
            aria-label={option.label}
            aria-pressed={active}
            onClick={() => onChangeAction(option.value)}
            className={cn(
              "flex size-8 items-center justify-center border-l transition-colors first:border-l-0",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
