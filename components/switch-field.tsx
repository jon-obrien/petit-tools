import { Label } from "@/components/ui/label";
import { Switch } from "@/components/switch";
import { cn } from "@/lib/utils";

export function SwitchField({
  id,
  label,
  checked,
  onChangeAction,
  className,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChangeAction: (checked: boolean) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onChangeAction={onChangeAction} />
    </div>
  );
}
