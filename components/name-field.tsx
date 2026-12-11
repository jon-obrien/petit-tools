"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// A labelled name input for projects and files. Give `value` and `onChangeAction` to control it, or
// `defaultValue` to let the form read it on submit.
export function NameField({
  id,
  label = "Name",
  maxLength,
  autoFocus = false,
  mono = false,
  defaultValue,
  value,
  onChangeAction,
}: {
  id: string;
  label?: string;
  maxLength: number;
  autoFocus?: boolean;
  mono?: boolean;
  defaultValue?: string;
  value?: string;
  onChangeAction?: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name="name"
        defaultValue={value === undefined ? defaultValue : undefined}
        value={value}
        onChange={onChangeAction && ((event) => onChangeAction(event.target.value))}
        autoFocus={autoFocus}
        maxLength={maxLength}
        className={mono ? "font-mono" : undefined}
      />
    </div>
  );
}
