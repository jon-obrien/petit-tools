import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// The square box on its own, for controls that already handle the click.
export function CheckboxMark({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "flex size-4 shrink-0 items-center justify-center border transition-colors",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted",
      )}
    >
      {checked && <Check className="size-3" />}
    </span>
  );
}

export function Checkbox({
  id,
  label,
  checked,
  disabled,
  onChangeAction,
}: {
  id?: string;
  // Names the box for screen readers when no visible label points at it.
  label?: string;
  checked: boolean;
  disabled?: boolean;
  onChangeAction: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      id={id}
      role="checkbox"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChangeAction(!checked)}
      className="disabled:opacity-50"
    >
      <CheckboxMark checked={checked} />
    </button>
  );
}
