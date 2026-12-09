"use client";

import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import Image from "next/image";
import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, StepForward, Upload } from "lucide-react";
import { SegmentedControl, type SegmentedOption } from "@/components/segmented-control";
import { IconToggleGroup, type IconToggleOption } from "@/components/icon-toggle-group";
import { zipSync } from "fflate";
import { AppHeader } from "@/components/layout/app-header";
import { FileDropzone } from "@/components/file-dropzone";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { SliderField } from "@/components/slider-field";
import { Switch } from "@/components/switch";
import { TabBar, type TabOption } from "@/components/tab-bar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/download";
import { parsePtc } from "@/lib/ptc/file";
import { IMAGE_FORMATS, canvasToBlob, fileToRgba, renderCell, renderMerged, type ImageFormat } from "@/lib/qr/canvas";
import { framesToPtc, readQrFrames } from "@/lib/qr/decode";
import { autoVersion, ptcToQrSet } from "@/lib/qr/encode";
import {
  DEFAULT_VERSION,
  ECC_LABELS,
  ECC_LEVELS,
  SIZE_PRESETS,
  cellSize,
  sideLength,
  type EccLevel,
  type QrLayout,
} from "@/lib/qr/layout";

type Tab = "make" | "read";
type Preview = "merged" | "singles";
type SinglesLayout = "grid" | "navigate";
type View = "merged" | "grid" | "navigate";
type Choice<T> = "auto" | T;
type MakeOptions = {
  zoom: Choice<number>;
  version: Choice<number>;
  ecc: Choice<EccLevel>;
  perRow: number;
  numbering: boolean;
};

const AUTO_ZOOM = 2;
const AUTO_ECC: EccLevel = "M";

const DEFAULT_OPTIONS: MakeOptions = {
  zoom: "auto",
  version: DEFAULT_VERSION,
  ecc: "auto",
  perRow: 5,
  numbering: true,
};

const TABS: TabOption<Tab>[] = [
  { value: "make", label: "Make" },
  { value: "read", label: "Read" },
];

const PREVIEWS: SegmentedOption<Preview>[] = [
  { value: "merged", label: "Merged" },
  { value: "singles", label: "Singles" },
];

const SINGLES_OPTIONS: IconToggleOption<SinglesLayout>[] = [
  { value: "grid", label: "Grid of codes", icon: LayoutGrid },
  { value: "navigate", label: "Step through codes", icon: StepForward },
];

const ZOOM_OPTIONS: SelectFieldOption<string>[] = [
  { value: "auto", label: `Automatic (${AUTO_ZOOM}×)` },
  ...[1, 2, 3, 4, 5].map((zoom) => ({ value: String(zoom), label: `${zoom}×` })),
];

const ECC_OPTIONS: SelectFieldOption<string>[] = [
  { value: "auto", label: `Automatic (${AUTO_ECC})` },
  ...ECC_LEVELS.map((level) => ({ value: level, label: ECC_LABELS[level] })),
];

export default function QrPage() {
  const [tab, setTab] = useState<Tab>("make");
  const [ptc, setPtc] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [options, setOptions] = useState<MakeOptions>(DEFAULT_OPTIONS);
  const [preview, setPreview] = useState<Preview>("merged");
  const [singlesLayout, setSinglesLayout] = useState<SinglesLayout>("grid");
  const view: View = preview === "merged" ? "merged" : singlesLayout;
  const [format, setFormat] = useState<ImageFormat>(IMAGE_FORMATS[0]);
  const [index, setIndex] = useState(0);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [readStatus, setReadStatus] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);

  const ecc: EccLevel = options.ecc === "auto" ? AUTO_ECC : options.ecc;
  const zoom = options.zoom === "auto" ? AUTO_ZOOM : options.zoom;
  const perRow = options.perRow;
  const autoSize = useMemo(() => (ptc ? autoVersion(ptc.bytes, ecc) : null), [ptc, ecc]);
  const version = options.version === "auto" ? autoSize : options.version;
  const layout: QrLayout = useMemo(() => ({ zoom, numbering: options.numbering }), [zoom, options.numbering]);

  const sizeOptions: SelectFieldOption<string>[] = [
    {
      value: "auto",
      label:
        autoSize === null
          ? "Automatic"
          : `Automatic (${presetLabel(autoSize)} ${sideLength(autoSize)}×${sideLength(autoSize)})`,
    },
    ...SIZE_PRESETS.map(({ label, version: v }) => ({
      value: String(v),
      label: `${label} (${sideLength(v)}×${sideLength(v)})`,
    })),
  ];

  const result = useMemo(() => {
    if (!ptc || version === null) return null;
    try {
      return { set: ptcToQrSet(ptc.bytes, { ecc, version }), error: null };
    } catch (err) {
      return { set: null, error: errorMessage(err) };
    }
  }, [ptc, ecc, version]);

  const set = result?.set ?? null;
  const count = set?.length ?? 0;
  const current = Math.min(index, Math.max(count - 1, 0));
  const cell = set ? cellSize(set[0].size, layout) : null;
  const mergedCols = Math.min(count, perRow);
  const mergedRows = Math.ceil(count / Math.max(mergedCols, 1));
  const side = version === null ? 0 : sideLength(version);

  const name = ptc?.name ?? "";
  const showNavigate = view === "navigate";
  const showGrid = view === "grid";
  const singlePreview = useMemo(
    () => (set && showNavigate ? renderCell(set[current], layout, current, count, name).toDataURL("image/png") : null),
    [set, showNavigate, current, count, layout, name],
  );
  const gridPreviews = useMemo(
    () =>
      set && showGrid
        ? set.map((modules, i) => renderCell(modules, layout, i, count, name).toDataURL("image/png"))
        : [],
    [set, showGrid, layout, count, name],
  );
  const mergedPreview = useMemo(
    () => (set ? renderMerged(set, layout, perRow, name).toDataURL("image/png") : null),
    [set, layout, perRow, name],
  );

  async function handlePtcFiles(files: File[]) {
    const file = files[0];
    setFileError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setPtc({ name: parsePtc(bytes).name, bytes });
      setIndex(0);
    } catch (err) {
      setPtc(null);
      setFileError(errorMessage(err));
    }
  }

  function handleMainDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) handlePtcFiles(files);
  }

  function setOption<K extends keyof MakeOptions>(key: K, value: MakeOptions[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
  }

  async function downloadPreview() {
    if (!set || !ptc) return;
    if (view === "merged") {
      const blob = await canvasToBlob(renderMerged(set, layout, perRow, ptc.name), format);
      downloadBlob(blob, `${ptc.name}_merged.${format.extension}`);
      return;
    }
    const files: Record<string, Uint8Array> = {};
    for (const [i, modules] of set.entries()) {
      const blob = await canvasToBlob(renderCell(modules, layout, i, count, ptc.name), format);
      files[`${ptc.name}#${i + 1}.${format.extension}`] = new Uint8Array(await blob.arrayBuffer());
    }
    downloadBlob(new Blob([zipSync(files, { level: 0 })]), `${ptc.name}_singles.zip`);
  }

  async function handleImageFiles(selected: File[]) {
    const files = [...selected].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (files.length === 0) return;
    setReadError(null);
    setReadStatus(null);
    try {
      const frames = [];
      for (const file of files) frames.push(...readQrFrames(await fileToRgba(file)));
      const bytes = framesToPtc(frames);
      const { name } = parsePtc(bytes);
      downloadBlob(new Blob([new Uint8Array(bytes)]), `${name}.PTC`);
      setReadStatus(`Rebuilt ${name}.PTC from ${frames.length} QR code${frames.length === 1 ? "" : "s"}.`);
    } catch (err) {
      setReadError(errorMessage(err));
    }
  }

  const downloadControls = (
    <div className="flex">
      <Button className="rounded-r-none" disabled={!set} onClick={downloadPreview}>
        {view === "merged" ? "Download" : "Download ZIP"}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              className="rounded-l-none border-l border-primary-foreground/20"
              disabled={!set}
              aria-label="Choose image format"
            />
          }
        >
          {`.${format.extension}`}
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {IMAGE_FORMATS.map((f) => (
            <DropdownMenuItem key={f.value} onClick={() => setFormat(f)}>
              {f.label} (.{f.extension})
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader backHref="/" actions={tab === "make" ? downloadControls : undefined}>
        <h1 className="truncate text-xl font-semibold">QR tools</h1>
      </AppHeader>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-r">
          <TabBar label="QR mode" options={TABS} value={tab} onChangeAction={setTab} className="px-5 pt-3" />

          {tab === "make" ? (
            <>
              <Section title="Preview">
                <SegmentedControl label="Preview" options={PREVIEWS} value={preview} onChangeAction={setPreview} className="flex w-full" />
              </Section>

              <Section title="Codes">
                <Field label="Zoom">
                  <SelectField
                    value={String(options.zoom)}
                    options={ZOOM_OPTIONS}
                    onChangeAction={(value) => setOption("zoom", parseChoice(value))}
                  />
                </Field>
                <Field label="Size">
                  <SelectField
                    value={String(options.version)}
                    options={sizeOptions}
                    onChangeAction={(value) => setOption("version", parseChoice(value))}
                  />
                </Field>
                <Field label="Correction">
                  <SelectField
                    value={String(options.ecc)}
                    options={ECC_OPTIONS}
                    onChangeAction={(value) => setOption("ecc", parseChoice(value) as Choice<EccLevel>)}
                  />
                </Field>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>QR codes per row</span>
                    <span>{perRow}</span>
                  </div>
                  <SliderField
                    disabled={showNavigate}
                    value={perRow}
                    min={1}
                    max={10}
                    onChangeAction={(value) => setOption("perRow", value)}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-3">
                  <Label htmlFor="numbering" className="text-sm font-normal">
                    Numbering
                  </Label>
                  <Switch
                    id="numbering"
                    checked={options.numbering}
                    onChangeAction={(checked) => setOption("numbering", checked)}
                  />
                </div>
              </Section>
            </>
          ) : null}
        </aside>

        <div className="relative flex min-w-0 flex-1">
        {tab === "make" && preview === "singles" && (
          <div className="absolute top-4 right-4 z-10">
            <IconToggleGroup label="Single codes layout" options={SINGLES_OPTIONS} value={singlesLayout} onChangeAction={setSinglesLayout} />
          </div>
        )}
        <main
          className="flex min-w-0 flex-1 overflow-auto p-6"
          onDragOver={tab === "make" && ptc ? (event) => event.preventDefault() : undefined}
          onDrop={tab === "make" && ptc ? handleMainDrop : undefined}
        >
          {tab === "make" ? (
            <div className="m-auto flex flex-col items-center gap-6">
              {ptc ? (
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept=".ptc"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    handlePtcFiles(files);
                  }}
                />
              ) : (
                <div className="w-80 space-y-2">
                  <FileDropzone id="ptc-file" accept=".ptc" onFilesAction={handlePtcFiles}>
                    <Upload className="size-5 text-muted-foreground" />
                    <p className="text-sm font-medium">Choose a .PTC file or drop it here</p>
                    <p className="text-xs text-muted-foreground">Nothing is uploaded</p>
                  </FileDropzone>
                  {fileError && <p className="text-center text-sm text-destructive">{fileError}</p>}
                </div>
              )}

              {result?.error && <p className="text-sm text-destructive">{result.error}</p>}

              {set && (
                <>
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-center text-sm">
                      <span className="font-medium">{ptc?.name}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {count} QR code{count === 1 ? "" : "s"} · {side}×{side} · correction {ecc} · zoom {zoom}×
                      </span>
                    </p>
                    <Button variant="outline" size="sm" onClick={() => replaceInputRef.current?.click()}>
                      Replace file
                    </Button>
                  </div>

                  {showGrid && cell && (
                    <div
                      className="grid gap-3"
                      style={{ gridTemplateColumns: `repeat(${perRow}, max-content)` }}
                    >
                      {gridPreviews.map((src, i) => (
                        <Image
                          key={i}
                          src={src}
                          alt={`QR code ${i + 1} of ${count}`}
                          width={cell.width}
                          height={cell.height}
                          unoptimized
                          className="[image-rendering:pixelated]"
                        />
                      ))}
                    </div>
                  )}

                  {showNavigate && singlePreview && cell && (
                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Previous code"
                        disabled={current === 0}
                        onClick={() => setIndex(current - 1)}
                      >
                        <ChevronLeft />
                      </Button>
                      <Image
                        src={singlePreview}
                        alt={`QR code ${current + 1} of ${count}`}
                        width={cell.width}
                        height={cell.height}
                        unoptimized
                        className="[image-rendering:pixelated]"
                      />
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Next code"
                        disabled={current === count - 1}
                        onClick={() => setIndex(current + 1)}
                      >
                        <ChevronRight />
                      </Button>
                    </div>
                  )}

                  {view === "merged" && mergedPreview && cell && (
                    <Image
                      src={mergedPreview}
                      alt={`Merged QR codes for ${ptc?.name}`}
                      width={mergedCols * cell.width}
                      height={mergedRows * cell.height}
                      unoptimized
                      className="block h-auto w-auto max-w-none [image-rendering:pixelated]"
                    />
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="m-auto flex w-80 flex-col items-center gap-3">
              <FileDropzone id="qr-images" accept="image/*" multiple onFilesAction={handleImageFiles}>
                <Upload className="size-5 text-muted-foreground" />
                <p className="text-sm font-medium">Choose QR images or drop them here</p>
                <p className="text-xs text-muted-foreground">Merged or separate images. Nothing is uploaded.</p>
              </FileDropzone>
              {readError && <p className="text-center text-sm text-destructive">{readError}</p>}
              {readStatus && <p className="text-center text-sm">{readStatus}</p>}
            </div>
          )}
        </main>
        </div>
      </div>
    </div>
  );
}

function Section({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`space-y-4 border-b p-5 ${className ?? ""}`}>
      <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function presetLabel(version: number) {
  return SIZE_PRESETS.find((preset) => preset.version === version)?.label ?? "";
}

function parseChoice<T extends string | number>(value: string): Choice<T> {
  if (value === "auto") return "auto";
  const numeric = Number(value);
  return (Number.isNaN(numeric) ? value : numeric) as T;
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong.";
}
