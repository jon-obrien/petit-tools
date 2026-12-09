import type { LucideIcon } from "lucide-react";
import { ControlGroup, controlItemClass } from "@/components/control-group";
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
    <ControlGroup label={label} className={className}>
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
            className={cn(controlItemClass(active), "w-8", !active && "text-muted-foreground hover:text-foreground")}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </ControlGroup>
  );
}
