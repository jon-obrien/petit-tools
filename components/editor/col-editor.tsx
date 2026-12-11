"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { ChannelField } from "@/components/editor/channel-field";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { SAVE_STATUS_TEXT, useAutoSave } from "@/components/editor/use-auto-save";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { cn } from "@/lib/utils";
import { createHistory, recordChange, redoChange, undoChange, type History } from "@/lib/editor/history";
import type { PtcFile } from "@/lib/ptc/file";
import { hex } from "@/lib/viewers/format";
import {
  CHANNEL_BITS,
  PALETTE_SIZE,
  channelLevel,
  colorChannelsAt,
  expandColor,
  withColor,
  type ColorChannels,
  type Rgb,
} from "@/lib/viewers/col";

const PALETTE_COLUMNS = 16;
const UNDO_KEY = "z";
const REDO_KEY = "y";
const HEX_DIGITS = 4;
const BYTE_BITS = 8;
const CHANNEL_MAX = 255;
const HEX_BASE = 16;
const HEX_PAIR_DIGITS = 2;

type Channel = keyof ColorChannels;

const CHANNELS: { key: Channel; label: string; rgbKey: keyof Rgb }[] = [
  { key: "red", label: "Red", rgbKey: "r" },
  { key: "green", label: "Green", rgbKey: "g" },
  { key: "blue", label: "Blue", rgbKey: "b" },
];

function hexColor({ r, g, b }: Rgb) {
  return [r, g, b].map((value) => value.toString(HEX_BASE).padStart(HEX_PAIR_DIGITS, "0")).join("");
}

// Edits the palette (COL) one colour at a time. Channels are edited as the device stores them,
// so a value typed in is exactly what gets saved.
export function ColEditor({
  file,
  onSaveAction,
}: {
  file: PtcFile;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const [history, setHistory] = useState(() => createHistory(file.data));
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<{ channel: Channel; value: number } | null>(null);
  const { status, scheduleSave } = useAutoSave(onSaveAction);
  // While a channel is being dragged or typed, the grid and preview show it before it's saved.
  const working = useMemo(() => {
    if (!preview) return history.present;
    const current = colorChannelsAt(history.present, selected);
    const level = channelLevel(preview.value, CHANNEL_BITS[preview.channel]);
    return withColor(history.present, selected, { ...current, [preview.channel]: level });
  }, [history.present, preview, selected]);
  const channels = colorChannelsAt(history.present, selected);
  const shown = colorChannelsAt(working, selected);
  const swatches = useMemo(
    () =>
      Array.from({ length: PALETTE_SIZE }, (_, index) => {
        const { r, g, b } = expandColor(colorChannelsAt(working, index));
        return `rgb(${r} ${g} ${b})`;
      }),
    [working],
  );
  const rawValue = working[selected * 2] | (working[selected * 2 + 1] << BYTE_BITS);

  function apply(next: History<Uint8Array>) {
    if (next === history) return;
    setHistory(next);
    scheduleSave(next.present);
  }

  // Channels are typed as 0-255, as the viewer shows them, and stored at the device's own depth.
  function setChannel(channel: Channel, value: number) {
    const level = channelLevel(value, CHANNEL_BITS[channel]);
    if (level === channels[channel]) return;
    apply(recordChange(history, withColor(history.present, selected, { ...channels, [channel]: level })));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === UNDO_KEY && !event.shiftKey) apply(undoChange(history));
    else if ((key === UNDO_KEY && event.shiftKey) || key === REDO_KEY) apply(redoChange(history));
    else return;
    event.preventDefault();
  }

  const rgb = expandColor(shown);
  const { r, g, b } = rgb;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" onKeyDown={onKeyDown}>
      <ViewerToolbar>
        <ViewerStatus>{SAVE_STATUS_TEXT[status]}</ViewerStatus>
        <HistoryButtons
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onUndoAction={() => apply(undoChange(history))}
          onRedoAction={() => apply(redoChange(history))}
        />
      </ViewerToolbar>
      <div className="flex min-h-0 flex-1 overflow-auto pr-3 [scrollbar-gutter:stable]">
        <div className="m-auto flex shrink-0 flex-col gap-6 md:flex-row md:items-start">
          <div
            className="grid w-fit shrink-0 content-start gap-px border bg-border p-px"
            style={{ gridTemplateColumns: `repeat(${PALETTE_COLUMNS}, minmax(0, 1fr))` }}
          >
            {swatches.map((color, index) => (
              <button
                key={index}
                type="button"
                title={`Colour ${index}`}
                aria-label={`Colour ${index}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className={cn(
                  "size-4 sm:size-6",
                  index === selected && "relative z-10 outline-2 outline-offset-1 outline-ring",
                )}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <div className="w-72 max-w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="size-12 border" style={{ backgroundColor: `rgb(${r} ${g} ${b})` }} />
              <div className="text-sm">
                <p>Colour {selected}</p>
                <p className="font-mono text-xs text-muted-foreground">#{hexColor(rgb)}</p>
                <p className="font-mono text-xs text-muted-foreground">Raw {hex(rawValue, HEX_DIGITS)}</p>
              </div>
            </div>
            {CHANNELS.map((item) => (
              <ChannelField
                key={item.key}
                id={`col-${item.key}`}
                label={item.label}
                value={rgb[item.rgbKey]}
                max={CHANNEL_MAX}
                onCommitAction={(value) => {
                  setPreview(null);
                  setChannel(item.key, value);
                }}
                onPreviewAction={(value) => setPreview(value === null ? null : { channel: item.key, value })}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
