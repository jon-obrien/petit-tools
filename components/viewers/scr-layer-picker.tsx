"use client";

import { Checkbox } from "@/components/checkbox";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { PtcFile } from "@/lib/ptc/file";
import type { FileSource } from "@/lib/system/use-system";

export type ScrLayer = "background" | "foreground";

export type ScrView = {
  layers: Record<ScrLayer, PtcFile | null>;
  active: ScrLayer;
  activeKey: string;
  simultaneous: boolean;
};

export const SCR_LAYERS: ScrLayer[] = ["background", "foreground"];
const LAYER_LABELS: Record<ScrLayer, string> = { background: "Background", foreground: "Foreground" };
// The choice for a layer that has no file. It isn't a file name, so it can't clash with one.
export const NO_LAYER = "none";
const NO_LAYER_LABEL = "None";

// Picks which layer is being edited, the project file for that layer, and whether both layers are shown.
export function ScrLayerPicker({
  files,
  active,
  onActiveAction,
  layerKeys,
  onLayerKeyAction,
  simultaneous,
  onSimultaneousAction,
}: {
  files: FileSource[];
  active: ScrLayer;
  onActiveAction: (layer: ScrLayer) => void;
  layerKeys: Record<ScrLayer, string>;
  onLayerKeyAction: (layer: ScrLayer, key: string) => void;
  simultaneous: boolean;
  onSimultaneousAction: (on: boolean) => void;
}) {
  const options: SelectFieldOption<string>[] = [
    { value: NO_LAYER, label: NO_LAYER_LABEL },
    ...files.map((file) => ({ value: file.key, label: file.label })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <Label>Layer</Label>
      <div role="group" aria-label="Layer" className="flex gap-1">
        {SCR_LAYERS.map((layer) => (
          <Button
            key={layer}
            variant={layer === active ? "default" : "outline"}
            size="sm"
            aria-pressed={layer === active}
            onClick={() => onActiveAction(layer)}
          >
            {LAYER_LABELS[layer]}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${active}-file`}>{LAYER_LABELS[active]} file</Label>
        <SelectField
          id={`${active}-file`}
          value={layerKeys[active]}
          options={options}
          onChangeAction={(key) => onLayerKeyAction(active, key)}
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="both-layers" checked={simultaneous} onChangeAction={onSimultaneousAction} />
        <Label htmlFor="both-layers">Both</Label>
      </div>
    </div>
  );
}
