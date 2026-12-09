"use client";

import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

export function SliderField({
  id,
  value,
  min,
  max,
  onChangeAction,
  disabled,
  className,
}: {
  id?: string;
  value: number;
  min: number;
  max: number;
  onChangeAction: (value: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Slider
      id={id}
      disabled={disabled}
      className={cn("w-full", className)}
      value={[value]}
      min={min}
      max={max}
      step={1}
      onValueChange={(next) => onChangeAction(typeof next === "number" ? next : next[0])}
    />
  );
}
