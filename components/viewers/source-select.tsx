"use client";

import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { Label } from "@/components/ui/label";
import type { FileSource } from "@/lib/system/use-system";

export function SourceSelect({
  id,
  label,
  sources,
  value,
  onChangeAction,
  placeholder,
}: {
  id: string;
  label: string;
  sources: FileSource[];
  value: string;
  onChangeAction: (key: string) => void;
  placeholder?: string;
}) {
  const options: SelectFieldOption<string>[] = sources.map((source) => ({ value: source.key, label: source.label }));
  if (placeholder && !value) options.unshift({ value: "", label: placeholder, disabled: true });

  return (
    <div className="flex min-w-48 flex-1 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <SelectField id={id} value={value} options={options}
        onChangeAction={onChangeAction}
      />
    </div>
  );
}
