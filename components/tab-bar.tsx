import { cn } from "@/lib/utils";

export type TabOption<T extends string> = {
  value: T;
  label: string;
};

export function TabBar<T extends string>({
  label,
  options,
  value,
  onChangeAction,
  className,
}: {
  label: string;
  options: TabOption<T>[];
  value: T;
  onChangeAction: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-5 border-b", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChangeAction(option.value)}
            className={cn(
              "-mb-px border-b-2 px-0.5 pb-2 text-sm font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
