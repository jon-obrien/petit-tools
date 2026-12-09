"use client";

import { useMemo, useRef, useState, type DragEvent, type RefObject } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, StepForward } from "lucide-react";
import { zipSync } from "fflate";
import { AppHeader } from "@/components/layout/app-header";
import { ItemList } from "@/components/item-list";
import { IconToggleGroup, type IconToggleOption } from "@/components/icon-toggle-group";
import { PanelField, PanelSection, PanelSlider } from "@/components/panel-section";
import { PixelatedImage } from "@/components/pixelated-image";
import { SegmentedControl, type SegmentedOption } from "@/components/segmented-control";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { SplitButton } from "@/components/split-button";
import { SwitchField } from "@/components/switch-field";
import { TabBar, type TabOption } from "@/components/tab-bar";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FileViewer } from "@/components/viewers/file-viewer";
import { ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { downloadBlob } from "@/lib/download";
import { parsePtc, type PtcFile } from "@/lib/ptc/file";
import { IMAGE_FORMATS, canvasToBlob, fileToRgba, renderCell, renderMerged, type ImageFormat } from "@/lib/qr/canvas";
import { framesToPtcs, readQrFrames } from "@/lib/qr/decode";
import { autoVersion, ptcToQrSet, type QrModules } from "@/lib/qr/encode";
import {
  ECC_LABELS,
  ECC_LEVELS,
  DEFAULT_VERSION,
  SIZE_PRESETS,
  cellSize,
  sideLength,
  type EccLevel,
  type QrLayout,
} from "@/lib/qr/layout";
import { useSystemFiles, useViewerSources } from "@/lib/system/use-system";

type Tab = "make" | "read";
type Preview = "merged" | "singles";
type SinglesLayout = "grid" | "navigate";
type Choice<T> = "auto" | T;
type MakeOptions = {
  zoom: Choice<number>;
  version: Choice<number>;
  ecc: Choice<EccLevel>;
  perRow: number;
  numbering: boolean;
  showName: boolean;
};
type ReadFile = { label: string; name: string; file: PtcFile; bytes: Uint8Array };

const AUTO_ZOOM = 2;
const ZOOM_LEVELS = [1, 2, 3, 4, 5];
const DEFAULT_PER_ROW = 5;
const MIN_PER_ROW = 1;
const MAX_PER_ROW = 10;
const AUTO_ECC: EccLevel = "M";

const DEFAULT_OPTIONS: MakeOptions = {
  zoom: "auto",
  version: DEFAULT_VERSION,
  ecc: "auto",
  perRow: DEFAULT_PER_ROW,
  numbering: true,
  showName: true,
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
  ...ZOOM_LEVELS.map((zoom) => ({ value: String(zoom), label: `${zoom}×` })),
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
  const view = preview === "merged" ? "merged" : singlesLayout;
  const [format, setFormat] = useState<ImageFormat>(IMAGE_FORMATS[0]);
  const [index, setIndex] = useState(0);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [readStatus, setReadStatus] = useState<string | null>(null);
  const [readErrors, setReadErrors] = useState<string[]>([]);
  const [readFiles, setReadFiles] = useState<ReadFile[]>([]);
  const [readSelected, setReadSelected] = useState<string | null>(null);
  const selectedReadLabel = readFiles.find((item) => item.label === readSelected)?.label ?? readFiles[0]?.label ?? null;

  const ecc: EccLevel = options.ecc === "auto" ? AUTO_ECC : options.ecc;
  const zoom = options.zoom === "auto" ? AUTO_ZOOM : options.zoom;
  const perRow = options.perRow;
  const autoSize = useMemo(() => (ptc ? autoVersion(ptc.bytes, ecc) : null), [ptc, ecc]);
  const version = options.version === "auto" ? autoSize : options.version;
  const layout: QrLayout = useMemo(
    () => ({ zoom, numbering: options.numbering, showName: options.showName }),
    [zoom, options.numbering, options.showName],
  );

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
  const side = version === null ? 0 : sideLength(version);
  const showNavigate = view === "navigate";
  const fileSummary = set
    ? `${count} QR code${count === 1 ? "" : "s"} · ${side}×${side} · correction ${ecc} · zoom ${zoom}×`
    : null;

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
    setReadErrors([]);
    setReadStatus(null);
    setReadFiles([]);
    setReadSelected(null);
    try {
      const frames = [];
      for (const file of files) frames.push(...readQrFrames(await fileToRgba(file)));
      const errors: string[] = [];
      const rebuilt: ReadFile[] = [];
      for (const set of framesToPtcs(frames)) {
        if ("error" in set) {
          errors.push(set.error);
          continue;
        }
        const file = parsePtc(set.bytes);
        rebuilt.push({ label: "", name: file.name, file, bytes: set.bytes });
      }
      const labeled = withUniqueLabels(rebuilt);
      setReadErrors(errors);
      setReadFiles(labeled);
      setReadSelected(labeled[0]?.label ?? null);
      if (labeled.length > 0) {
        setReadStatus(
          `Rebuilt ${labeled.length} file${labeled.length === 1 ? "" : "s"} from ${frames.length} QR code${frames.length === 1 ? "" : "s"}.`,
        );
      }
    } catch (err) {
      setReadErrors([errorMessage(err)]);
    }
  }

  function downloadReadFiles() {
    if (readFiles.length === 0) return;
    if (readFiles.length === 1) {
      downloadBlob(new Blob([new Uint8Array(readFiles[0].bytes)]), readFiles[0].label);
      return;
    }
    const entries: Record<string, Uint8Array> = {};
    for (const item of readFiles) entries[item.label] = item.bytes;
    downloadBlob(new Blob([new Uint8Array(zipSync(entries))]), `${readFiles[0].name}.zip`);
  }

  function clearRead() {
    setReadFiles([]);
    setReadSelected(null);
    setReadStatus(null);
    setReadErrors([]);
  }

  const readControls =
    readFiles.length > 0 ? (
      <Button variant="outline" onClick={downloadReadFiles}>
        {readFiles.length === 1 ? "Download .PTC" : "Download .zip"}
      </Button>
    ) : undefined;

  const downloadControls = (
    <SplitButton
      disabled={!set}
      menuLabel={`.${format.extension}`}
      onClickAction={downloadPreview}
      menu={IMAGE_FORMATS.map((f) => (
        <DropdownMenuItem key={f.value} onClick={() => setFormat(f)}>
          {f.label} (.{f.extension})
        </DropdownMenuItem>
      ))}
    >
      {view === "merged" ? "Download" : "Download ZIP"}
    </SplitButton>
  );

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader backHref="/" actions={tab === "make" ? downloadControls : readControls}>
        <h1 className="truncate text-xl font-semibold">QR tools</h1>
      </AppHeader>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-r">
          <TabBar label="QR mode" options={TABS} value={tab} onChangeAction={setTab} className="px-5 pt-3" />
          {tab === "make" ? (
            <MakeSidebar
              file={ptc ? { name: ptc.name, summary: fileSummary, error: result?.error ?? null } : null}
              preview={preview}
              onPreviewAction={setPreview}
              options={options}
              sizeOptions={sizeOptions}
              navigating={showNavigate}
              onOptionAction={setOption}
              onReplaceAction={() => replaceInputRef.current?.click()}
            />
          ) : (
            <ReadSidebar
              files={readFiles}
              selectedLabel={selectedReadLabel}
              onSelectAction={setReadSelected}
              status={readStatus}
              errors={readErrors}
              onClearAction={clearRead}
            />
          )}
        </aside>

        <main
          className="flex min-w-0 flex-1 flex-col overflow-auto p-6"
          onDragOver={tab === "make" && ptc ? (event) => event.preventDefault() : undefined}
          onDrop={tab === "make" && ptc ? handleMainDrop : undefined}
        >
          {tab === "make" ? (
            <MakePreview
              fileName={ptc?.name ?? null}
              fileError={fileError}
              inputRef={replaceInputRef}
              onFilesAction={handlePtcFiles}
              set={set}
              layout={layout}
              perRow={perRow}
              preview={preview}
              singlesLayout={singlesLayout}
              onSinglesLayoutAction={setSinglesLayout}
              index={index}
              onIndexAction={setIndex}
            />
          ) : (
            <ReadMain
              files={readFiles}
              selectedLabel={selectedReadLabel}
              onFilesAction={handleImageFiles}
              status={readStatus}
              errors={readErrors}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function MakeSidebar({
  file,
  preview,
  onPreviewAction,
  options,
  sizeOptions,
  navigating,
  onOptionAction,
  onReplaceAction,
}: {
  file: { name: string; summary: string | null; error: string | null } | null;
  preview: Preview;
  onPreviewAction: (preview: Preview) => void;
  options: MakeOptions;
  sizeOptions: SelectFieldOption<string>[];
  navigating: boolean;
  onOptionAction: <K extends keyof MakeOptions>(key: K, value: MakeOptions[K]) => void;
  onReplaceAction: () => void;
}) {
  return (
    <>
      {file && (
        <PanelSection title="File">
          <div className="space-y-1">
            <p className="truncate font-medium">{file.name}</p>
            {file.summary && <p className="text-sm text-muted-foreground">{file.summary}</p>}
            {file.error && <p className="text-sm text-destructive">{file.error}</p>}
          </div>
          <Button variant="outline" className="w-full" onClick={onReplaceAction}>
            Replace file
          </Button>
        </PanelSection>
      )}

      <PanelSection title="Preview">
        <SegmentedControl
          label="Preview"
          options={PREVIEWS}
          value={preview}
          onChangeAction={onPreviewAction}
          className="flex w-full"
        />
      </PanelSection>

      <PanelSection title="Codes">
        <PanelField label="Zoom">
          <SelectField
            value={String(options.zoom)}
            options={ZOOM_OPTIONS}
            onChangeAction={(value) => onOptionAction("zoom", parseChoice(value))}
          />
        </PanelField>
        <PanelField label="Size">
          <SelectField
            value={String(options.version)}
            options={sizeOptions}
            onChangeAction={(value) => onOptionAction("version", parseChoice(value))}
          />
        </PanelField>
        <PanelField label="Correction">
          <SelectField
            value={String(options.ecc)}
            options={ECC_OPTIONS}
            onChangeAction={(value) => onOptionAction("ecc", parseChoice(value) as Choice<EccLevel>)}
          />
        </PanelField>
        <PanelSlider
          label="QR codes per row"
          value={options.perRow}
          min={MIN_PER_ROW}
          max={MAX_PER_ROW}
          disabled={navigating}
          onChangeAction={(value) => onOptionAction("perRow", value)}
        />
        <SwitchField
          id="numbering"
          label="Numbering"
          checked={options.numbering}
          onChangeAction={(checked) => onOptionAction("numbering", checked)}
          className="pt-3"
        />
        <SwitchField
          id="show-name"
          label="Program name"
          checked={options.showName}
          onChangeAction={(checked) => onOptionAction("showName", checked)}
          className="pt-3"
        />
      </PanelSection>
    </>
  );
}

function MakePreview({
  fileName,
  fileError,
  inputRef,
  onFilesAction,
  set,
  layout,
  perRow,
  preview,
  singlesLayout,
  onSinglesLayoutAction,
  index,
  onIndexAction,
}: {
  fileName: string | null;
  fileError: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onFilesAction: (files: File[]) => void;
  set: QrModules[] | null;
  layout: QrLayout;
  perRow: number;
  preview: Preview;
  singlesLayout: SinglesLayout;
  onSinglesLayoutAction: (layout: SinglesLayout) => void;
  index: number;
  onIndexAction: (index: number) => void;
}) {
  const view = preview === "merged" ? "merged" : singlesLayout;
  const name = fileName ?? "";
  const count = set?.length ?? 0;
  const current = Math.min(index, Math.max(count - 1, 0));
  const cell = set ? cellSize(set[0].size, layout) : null;
  const mergedCols = Math.min(count, perRow);
  const mergedRows = Math.ceil(count / Math.max(mergedCols, 1));

  const singlePreview = useMemo(
    () =>
      set && view === "navigate" ? renderCell(set[current], layout, current, count, name).toDataURL("image/png") : null,
    [set, view, current, count, layout, name],
  );
  const gridPreviews = useMemo(
    () =>
      set && view === "grid"
        ? set.map((modules, i) => renderCell(modules, layout, i, count, name).toDataURL("image/png"))
        : [],
    [set, view, layout, count, name],
  );
  const mergedPreview = useMemo(
    () => (set ? renderMerged(set, layout, perRow, name).toDataURL("image/png") : null),
    [set, layout, perRow, name],
  );

  return (
    <>
      <ViewerToolbar>
        {preview === "singles" && (
          <div className="ml-auto">
            <IconToggleGroup
              label="Single codes layout"
              options={SINGLES_OPTIONS}
              value={singlesLayout}
              onChangeAction={onSinglesLayoutAction}
            />
          </div>
        )}
      </ViewerToolbar>
      <div className="m-auto flex flex-col items-center gap-6">
        {fileName === null ? (
          <div className="w-80 space-y-2">
            <UploadDropzone
              id="ptc-file"
              accept=".ptc"
              onFilesAction={onFilesAction}
              title="Choose a .PTC file or drop it here"
              hint="Nothing is uploaded"
            />
            {fileError && <p className="text-center text-sm text-destructive">{fileError}</p>}
          </div>
        ) : (
          <input
            ref={inputRef}
            type="file"
            accept=".ptc"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              onFilesAction(files);
            }}
          />
        )}

        {set && cell && view === "grid" && (
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${perRow}, max-content)` }}>
            {gridPreviews.map((src, i) => (
              <PixelatedImage
                key={i}
                src={src}
                alt={`QR code ${i + 1} of ${count}`}
                width={cell.width}
                height={cell.height}
              />
            ))}
          </div>
        )}

        {set && cell && view === "navigate" && singlePreview && (
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous code"
              disabled={current === 0}
              onClick={() => onIndexAction(current - 1)}
            >
              <ChevronLeft />
            </Button>
            <PixelatedImage
              src={singlePreview}
              alt={`QR code ${current + 1} of ${count}`}
              width={cell.width}
              height={cell.height}
            />
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next code"
              disabled={current === count - 1}
              onClick={() => onIndexAction(current + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}

        {set && cell && view === "merged" && mergedPreview && (
          <PixelatedImage
            src={mergedPreview}
            alt={`Merged QR codes for ${name}`}
            width={mergedCols * cell.width}
            height={mergedRows * cell.height}
            className="block h-auto w-auto max-w-none"
          />
        )}
      </div>
    </>
  );
}

function ReadSidebar({
  files,
  selectedLabel,
  onSelectAction,
  status,
  errors,
  onClearAction,
}: {
  files: ReadFile[];
  selectedLabel: string | null;
  onSelectAction: (label: string) => void;
  status: string | null;
  errors: string[];
  onClearAction: () => void;
}) {
  if (files.length === 0) return null;

  return (
    <>
      <PanelSection title="File">
        <div className="space-y-1 text-sm">
          {status && <p>{status}</p>}
          {errors.map((error) => (
            <p key={error} className="text-destructive">
              {error}
            </p>
          ))}
        </div>
        <Button variant="outline" className="w-full" onClick={onClearAction}>
          Read another set
        </Button>
      </PanelSection>
      <PanelSection title="Files">
        <ItemList
          items={files.map((file) => ({ id: file.label, label: file.label }))}
          selected={selectedLabel}
          onSelectAction={onSelectAction}
          className="font-mono text-sm"
        />
      </PanelSection>
    </>
  );
}

function ReadMain({
  files,
  selectedLabel,
  onFilesAction,
  status,
  errors,
}: {
  files: ReadFile[];
  selectedLabel: string | null;
  onFilesAction: (files: File[]) => void;
  status: string | null;
  errors: string[];
}) {
  const system = useSystemFiles();
  const readLoaded = useMemo(
    () => Object.fromEntries(files.map((item) => [item.label, { file: item.file, bytes: item.bytes }])),
    [files],
  );
  const sources = useViewerSources(system, readLoaded);
  const selected = files.find((item) => item.label === selectedLabel);

  if (selected) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <FileViewer name={selected.label} file={selected.file} sources={sources} />
      </div>
    );
  }

  return (
    <>
      <ViewerToolbar />
      <div className="m-auto flex w-80 flex-col items-center gap-3">
        <UploadDropzone
          id="qr-images"
          accept="image/*"
          multiple
          onFilesAction={onFilesAction}
          title="Choose QR images or drop them here"
          hint="Merged or separate images. Nothing is uploaded."
        />
        {errors.map((error) => (
          <p key={error} className="text-center text-sm text-destructive">
            {error}
          </p>
        ))}
        {status && <p className="text-center text-sm">{status}</p>}
      </div>
    </>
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

// Files with the same name get a number after the name, so each one has its own list entry and zip entry.
function withUniqueLabels(items: ReadFile[]): ReadFile[] {
  const totals = new Map<string, number>();
  for (const item of items) totals.set(item.name, (totals.get(item.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  return items.map((item) => {
    const count = (seen.get(item.name) ?? 0) + 1;
    seen.set(item.name, count);
    const suffix = (totals.get(item.name) ?? 0) > 1 ? ` (${count})` : "";
    return { ...item, label: `${item.name}${suffix}.PTC` };
  });
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong.";
}
