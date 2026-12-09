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
    <div role="group" aria-label={label} className={cn("inline-flex border", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChangeAction(option.value)}
            className={cn(
              "h-8 flex-1 border-l px-3 text-sm transition-colors first:border-l-0",
              active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
