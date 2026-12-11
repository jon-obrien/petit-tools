"use client";

import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { SwitchField } from "@/components/switch-field";
import { useShowSystemFiles } from "@/components/use-show-system-files";
import { Label } from "@/components/ui/label";
import { systemKeyOf } from "@/lib/system/files";
import type { FileSource } from "@/lib/system/use-system";
import { decodePalette } from "@/lib/viewers/col";

// The number of colours shown as swatches: the first palette row.
const SWATCH_COUNT = 16;

function swatchColors(source: FileSource) {
  return decodePalette(source.file.data)
    .slice(0, SWATCH_COUNT)
    .map((color) => `rgb(${color.r}, ${color.g}, ${color.b})`);
}

export function SourceSelect({
  id,
  label,
  sources,
  value,
  onChangeAction,
  placeholder,
  swatches = false,
}: {
  id: string;
  label: string;
  sources: FileSource[];
  value: string;
  onChangeAction: (key: string) => void;
  placeholder?: string;
  // Shows the first palette row as colour swatches. Only palette files have colours to show.
  swatches?: boolean;
}) {
  const [showSystem, setShowSystem] = useShowSystemFiles();
  // A system file that is hidden stays listed while it's the current choice, so the select always shows it.
  const listed = sources.filter((source) => showSystem || systemKeyOf(source.key) === null || source.key === value);
  const options: SelectFieldOption<string>[] = listed.map((source) => ({
    value: source.key,
    label: source.label,
    swatches: swatches ? swatchColors(source) : undefined,
  }));
  if (placeholder && !value) options.unshift({ value: "", label: placeholder, disabled: true });

  return (
    <div className="flex min-w-48 flex-1 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <SelectField
        id={id}
        value={value}
        options={options}
        onChangeAction={onChangeAction}
        header={
          <SwitchField
            id={`${id}-system`}
            label="Show system files"
            checked={showSystem}
            onChangeAction={setShowSystem}
            className="border-b px-2.5 py-2"
          />
        }
      />
    </div>
  );
}
