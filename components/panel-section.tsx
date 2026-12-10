import type { ReactNode } from "react";
import { SliderField } from "@/components/slider-field";

export function PanelSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b p-5">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PanelField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function PanelSlider({
  id,
  label,
  value,
  min,
  max,
  disabled,
  onChangeAction,
}: {
  id?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChangeAction: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <SliderField id={id} disabled={disabled} value={value} min={min} max={max} onChangeAction={onChangeAction} />
    </div>
  );
}
