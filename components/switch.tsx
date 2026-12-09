import { cn } from "@/lib/utils";

export function Switch({
  id,
  checked,
  onChangeAction,
}: {
  id?: string;
  checked: boolean;
  onChangeAction: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChangeAction(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center border transition-colors",
        checked ? "border-primary bg-primary" : "border-border bg-muted",
      )}
    >
      <span
        className={cn(
          "block size-3.5 transition-transform",
          checked ? "translate-x-4.5 bg-primary-foreground" : "translate-x-0.5 bg-foreground",
        )}
      />
    </button>
  );
}
