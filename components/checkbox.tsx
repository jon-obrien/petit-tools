import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function Checkbox({
  id,
  checked,
  disabled,
  onChangeAction,
}: {
  id?: string;
  checked: boolean;
  disabled?: boolean;
  onChangeAction: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      id={id}
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChangeAction(!checked)}
      className={cn(
        "flex size-4 shrink-0 items-center justify-center border transition-colors disabled:opacity-50",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted",
      )}
    >
      {checked && <Check className="size-3" />}
    </button>
  );
}
