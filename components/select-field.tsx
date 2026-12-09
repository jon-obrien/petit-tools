"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectFieldOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

export function SelectField<T extends string>({
  id,
  value,
  options,
  onChangeAction,
  className,
}: {
  id?: string;
  value: T;
  options: SelectFieldOption<T>[];
  onChangeAction: (value: T) => void;
  className?: string;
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
        <SelectValue>{options.find((option) => option.value === value)?.label ?? value}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
