import { ControlGroup, controlItemClass } from "@/components/control-group";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChangeAction,
  className,
}: {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChangeAction: (value: T) => void;
  className?: string;
}) {
  return (
    <ControlGroup label={label} className={className}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChangeAction(option.value)}
            className={cn(controlItemClass(active), "flex-1 px-3 text-sm whitespace-nowrap")}
          >
            {option.label}
          </button>
        );
      })}
    </ControlGroup>
  );
}
