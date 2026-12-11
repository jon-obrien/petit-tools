"use client";

import { useMemo, useState } from "react";
import { ScrEditor } from "@/components/editor/scr-editor";
import { NO_LAYER, ScrLayerPicker, type ScrLayer, type ScrView } from "@/components/viewers/scr-layer-picker";
import { ScrViewer } from "@/components/viewers/scr-viewer";
import { useScrBanks } from "@/components/viewers/use-scr-banks";
import type { FileSource } from "@/lib/system/use-system";

// Opens an SCR file. It starts as the background, with no foreground and only the background shown.
// Each layer can be set to any SCR file in the project, and the choice is not remembered.
export function ScrWorkspace({
  fileKey,
  files,
  tiles,
  palettes,
  onSaveFileAction,
}: {
  fileKey: string;
  files: FileSource[];
  tiles: FileSource[];
  palettes: FileSource[];
  onSaveFileAction?: (key: string, data: Uint8Array) => Promise<void>;
}) {
  const [layerKeys, setLayerKeys] = useState<Record<ScrLayer, string>>({ background: fileKey, foreground: NO_LAYER });
  const [active, setActive] = useState<ScrLayer>("background");
  const [simultaneous, setSimultaneous] = useState(false);
  const banking = useScrBanks(tiles);

  const layers = useMemo(() => {
    const find = (key: string) => files.find((file) => file.key === key)?.file ?? null;
    return { background: find(layerKeys.background), foreground: find(layerKeys.foreground) };
  }, [files, layerKeys]);

  const view: ScrView = { layers, active, activeKey: layerKeys[active], simultaneous };

  function setLayerKey(layer: ScrLayer, key: string) {
    setLayerKeys((current) => ({ ...current, [layer]: key }));
  }

  const layerPicker = (
    <ScrLayerPicker
      files={files}
      active={active}
      onActiveAction={setActive}
      layerKeys={layerKeys}
      onLayerKeyAction={setLayerKey}
      simultaneous={simultaneous}
      onSimultaneousAction={setSimultaneous}
    />
  );

  const save = onSaveFileAction;
  if (save) {
    return (
      <ScrEditor
        view={view}
        banking={banking}
        palettes={palettes}
        tiles={tiles}
        layerPicker={layerPicker}
        onSaveAction={(data) => save(layerKeys[active], data)}
      />
    );
  }
  return <ScrViewer view={view} banking={banking} palettes={palettes} tiles={tiles} layerPicker={layerPicker} />;
}
