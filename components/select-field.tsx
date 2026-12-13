"use client";

import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectFieldOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
  // CSS colours shown as a row of swatches after the label.
  swatches?: string[];
};

function OptionContent<T extends string>({ option }: { option: SelectFieldOption<T> }) {
  return (
    <span className="flex items-center gap-3">
      {option.label}
      {option.swatches && (
        <span className="flex gap-px border bg-border p-px" aria-hidden>
          {option.swatches.map((color, index) => (
            <span key={index} className="size-2.5" style={{ backgroundColor: color }} />
          ))}
        </span>
      )}
    </span>
  );
}

export function SelectField<T extends string>({
  id,
  value,
  options,
  onChangeAction,
  className,
  header,
}: {
  id?: string;
  value: T;
  options: SelectFieldOption<T>[];
  onChangeAction: (value: T) => void;
  className?: string;
  // Shown at the top of the open list, above the options.
  header?: ReactNode;
}) {
  return (
    <Select
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={value}
      onValueChange={(next) => {
        if (next) onChangeAction(next as T);
      }}
    >
      <SelectTrigger id={id} className={cn("w-full", className)}>
        <SelectValue>
          {(() => {
            const selected = options.find((option) => option.value === value);
            return selected ? <OptionContent option={selected} /> : value;
          })()}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false}>
        {header}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            <OptionContent option={option} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
