"use client";

import { useMemo, useRef, useState, type DragEvent, type RefObject } from "react";
import { ChevronLeft, ChevronRight, Download, EllipsisVertical, LayoutGrid, StepForward } from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
import { ItemList } from "@/components/item-list";
import { IconToggleGroup, type IconToggleOption } from "@/components/icon-toggle-group";
import { ProgressBar } from "@/components/progress-bar";
import { PanelField, PanelSection, PanelSlider } from "@/components/panel-section";
import { PixelatedImage } from "@/components/pixelated-image";
import { SegmentedControl, type SegmentedOption } from "@/components/segmented-control";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { SwitchField } from "@/components/switch-field";
import { TabBar, type TabOption } from "@/components/tab-bar";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ImportDialog } from "@/components/import-dialog";
import { FileViewer } from "@/components/viewers/file-viewer";
import { ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { entryFromPtc, type ImportEntry } from "@/lib/import";
import {
  ARCHIVE_FORMATS,
  archiveExtension,
  createArchive,
  extractArchive,
  isArchiveName,
  type ArchiveFormat,
} from "@/lib/archive/archive";
import { downloadBlob } from "@/lib/download";
import { parsePtc, type PtcFile } from "@/lib/ptc/file";
import { IMAGE_FORMATS, fileToRgba, renderCell, renderMerged, type ImageFormat } from "@/lib/qr/canvas";
import { framesToPtcs } from "@/lib/qr/decode";
import { QrReadCancelledError, readQrFramesInWorker } from "@/lib/qr/read-frames";
import { qrImagesFor, type QrExportOptions } from "@/lib/qr/export";
import { readImageFiles } from "@/lib/qr/images";
import { autoVersion, ptcToQrSet, type QrModules } from "@/lib/qr/encode";
import {
  ECC_LABELS,
  ECC_LEVELS,
  DEFAULT_PER_ROW,
  DEFAULT_VERSION,
  DEFAULT_ZOOM,
  MAX_PER_ROW,
  MIN_PER_ROW,
  SIZE_PRESETS,
  ZOOM_LEVELS,
  cellSize,
  sideLength,
  type EccLevel,
  type QrLayout,
} from "@/lib/qr/layout";
import { useSystemFiles, useViewerSources } from "@/lib/system/use-system";
import { useWheelStep } from "@/lib/use-wheel-step";
import { cn } from "@/lib/utils";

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
type PtcEntry = { name: string; bytes: Uint8Array };

const QR_ARCHIVE_NAME = "qr_codes";
const READ_CANCELLED_MESSAGE = "Reading cancelled.";
const PERCENT_SCALE = 100;
const PTC_EXTENSION = /\.ptc$/i;
const MACOS_METADATA_FOLDER = "__MACOSX/";

const AUTO_ZOOM = DEFAULT_ZOOM;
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

const IMAGE_FORMAT_OPTIONS: SelectFieldOption<string>[] = IMAGE_FORMATS.map((format) => ({
  value: format.value,
  label: `${format.label} (.${format.extension})`,
}));

const ARCHIVE_OPTIONS: SegmentedOption<ArchiveFormat>[] = ARCHIVE_FORMATS.map((format) => ({
  value: format.value,
  label: format.label,
}));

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
  const [ptcFiles, setPtcFiles] = useState<PtcEntry[]>([]);
  const [ptcSelected, setPtcSelected] = useState<string | null>(null);
  const ptc = ptcFiles.find((item) => item.name === ptcSelected) ?? null;
  const [options, setOptions] = useState<MakeOptions>(DEFAULT_OPTIONS);
  const [preview, setPreview] = useState<Preview>("merged");
  const [singlesLayout, setSinglesLayout] = useState<SinglesLayout>("grid");
  const view = preview === "merged" ? "merged" : singlesLayout;
  const [format, setFormat] = useState<ImageFormat>(IMAGE_FORMATS[0]);
  const [archive, setArchive] = useState<ArchiveFormat>("zip");
  const [index, setIndex] = useState(0);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [readStatus, setReadStatus] = useState<string | null>(null);
  const [readErrors, setReadErrors] = useState<string[]>([]);
  const [readProgress, setReadProgress] = useState<ReadProgressState | null>(null);
  const readAbortRef = useRef<AbortController | null>(null);
  const [readFiles, setReadFiles] = useState<ReadFile[]>([]);
  const [readSelected, setReadSelected] = useState<string | null>(null);
  const selectedReadLabel = readFiles.find((item) => item.label === readSelected)?.label ?? readFiles[0]?.label ?? null;
  const readInputRef = useRef<HTMLInputElement>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importSession, setImportSession] = useState(0);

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

  async function handlePtcFiles(selected: File[]) {
    const loaded: PtcEntry[] = [];
    const errors: string[] = [];
    const addPtc = (source: string, bytes: Uint8Array) => {
      try {
        const { name } = parsePtc(bytes);
        if (loaded.some((item) => item.name === name)) {
          errors.push(`${source}: another file is called ${name}.`);
          return;
        }
        loaded.push({ name, bytes });
      } catch (err) {
        errors.push(`${source}: ${errorMessage(err)}`);
      }
    };
    for (const file of selected) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!isArchiveName(file.name)) {
          addPtc(file.name, bytes);
          continue;
        }
        const contents = await extractArchive(file.name, bytes);
        for (const [path, data] of Object.entries(contents)) {
          if (isPtcPath(path)) addPtc(`${file.name}/${path}`, data);
        }
      } catch (err) {
        errors.push(`${file.name}: ${errorMessage(err)}`);
      }
    }
    setPtcFiles(loaded);
    setPtcSelected(loaded[0]?.name ?? null);
    setIndex(0);
    setFileError(errors.length > 0 ? errors.join(" ") : null);
  }

  function handleMainDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) handlePtcFiles(files);
  }

  function setOption<K extends keyof MakeOptions>(key: K, value: MakeOptions[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
  }

  // One merged image is downloaded as it is. Anything else is downloaded as one archive of the QR images.
  async function downloadFiles(files: PtcEntry[]) {
    if (files.length === 0) return;
    const exportOptions: QrExportOptions = {
      ecc,
      version: options.version === "auto" ? null : options.version,
      layout,
      perRow,
      format,
      view: preview === "merged" ? "merged" : "singles",
    };
    const images: Record<string, Uint8Array> = {};
    for (const file of files) Object.assign(images, await qrImagesFor(file.bytes, exportOptions));
    if (files.length === 1 && exportOptions.view === "merged") {
      const [[fileName, bytes]] = Object.entries(images);
      downloadBlob(new Blob([new Uint8Array(bytes)]), fileName);
      return;
    }
    const archiveName = files.length === 1 ? `${files[0].name}_singles` : QR_ARCHIVE_NAME;
    const archiveBytes = await createArchive(images, archive);
    downloadBlob(new Blob([new Uint8Array(archiveBytes)]), `${archiveName}.${archiveExtension(archive)}`);
  }

  async function handleImageFiles(selected: File[]) {
    setReadErrors([]);
    setReadStatus(null);
    setReadFiles([]);
    setReadSelected(null);
    const abort = new AbortController();
    readAbortRef.current = abort;
    try {
      const files = (await readImageFiles(selected)).sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      );
      if (files.length === 0) {
        setReadErrors(["No QR images were found."]);
        return;
      }
      const frames = [];
      for (const [fileIndex, image] of files.entries()) {
        setReadProgress({ file: fileIndex, files: files.length, done: 0, total: 0 });
        const rgba = await fileToRgba(image);
        frames.push(
          ...(await readQrFramesInWorker(
            rgba,
            ({ done, total }) => setReadProgress({ file: fileIndex, files: files.length, done, total }),
            abort.signal,
          )),
        );
      }
      setReadProgress(null);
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
      if (err instanceof QrReadCancelledError) setReadStatus(READ_CANCELLED_MESSAGE);
      else setReadErrors([errorMessage(err)]);
    } finally {
      setReadProgress(null);
      readAbortRef.current = null;
    }
  }

  function cancelRead() {
    readAbortRef.current?.abort();
  }

  function downloadReadFile(label: string) {
    const item = readFiles.find((file) => file.label === label);
    if (item) downloadBlob(new Blob([new Uint8Array(item.bytes)]), item.label);
  }

  async function downloadReadFiles() {
    if (readFiles.length === 0) return;
    if (readFiles.length === 1) {
      downloadBlob(new Blob([new Uint8Array(readFiles[0].bytes)]), readFiles[0].label);
      return;
    }
    const entries: Record<string, Uint8Array> = {};
    for (const item of readFiles) entries[item.label] = item.bytes;
    const archiveBytes = await createArchive(entries, archive);
    downloadBlob(new Blob([new Uint8Array(archiveBytes)]), `${readFiles[0].name}.${archiveExtension(archive)}`);
  }

  const readImportEntries: ImportEntry[] = readFiles.map((item) => entryFromPtc(item.label, item.label, item.file));

  function openReadImport() {
    setImportSession((session) => session + 1);
    setImportOpen(true);
  }

  const readControls =
    readFiles.length > 0 ? (
      <>
        <Button variant="outline" onClick={openReadImport}>
          Import
        </Button>
      </>
    ) : undefined;

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader backHref="/" actions={tab === "make" ? undefined : readControls}>
        <h1 className="truncate text-xl font-semibold">QR tools</h1>
      </AppHeader>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="flex max-h-[45dvh] w-full shrink-0 flex-col overflow-y-auto pr-3 border-b md:max-h-none md:w-72 md:border-r md:border-b-0">
          <TabBar label="QR mode" options={TABS} value={tab} onChangeAction={setTab} className="px-5 pt-3" />
          {tab === "make" ? (
            <MakeSidebar
              files={ptcFiles}
              selected={ptcSelected}
              summary={fileSummary}
              error={result?.error ?? null}
              preview={preview}
              onPreviewAction={setPreview}
              options={options}
              sizeOptions={sizeOptions}
              navigating={showNavigate}
              onOptionAction={setOption}
              format={format}
              onFormatAction={setFormat}
              archive={archive}
              onArchiveAction={setArchive}
              onSelectAction={(name) => {
                setPtcSelected(name);
                setIndex(0);
              }}
              onDownloadAction={(name) => void downloadFiles(ptcFiles.filter((item) => item.name === name))}
              onDownloadAllAction={() => void downloadFiles(ptcFiles)}
              onChooseAction={() => replaceInputRef.current?.click()}
            />
          ) : (
            <ReadSidebar
              files={readFiles}
              selectedLabel={selectedReadLabel}
              onSelectAction={setReadSelected}
              onDownloadAction={downloadReadFile}
              archive={archive}
              onArchiveAction={setArchive}
              onDownloadAllAction={() => void downloadReadFiles()}
              onChooseAction={() => readInputRef.current?.click()}
              status={readStatus}
              errors={readErrors}
            />
          )}
        </aside>

        <main
          className="flex min-w-0 flex-1 flex-col overflow-auto p-6 pr-8"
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
              progress={readProgress}
              onCancelAction={cancelRead}
            />
          )}
        </main>
      </div>

      <input
        ref={readInputRef}
        type="file"
        accept="image/*,.zip,.7z"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) void handleImageFiles(files);
        }}
      />

      <ImportDialog
        key={`import-${importSession}`}
        open={importOpen}
        onOpenChangeAction={setImportOpen}
        initialEntries={readImportEntries}
        onImportedAction={() => undefined}
      />
    </div>
  );
}

function MakeSidebar({
  files,
  selected,
  summary,
  error,
  preview,
  onPreviewAction,
  options,
  sizeOptions,
  navigating,
  onOptionAction,
  format,
  onFormatAction,
  archive,
  onArchiveAction,
  onSelectAction,
  onDownloadAction,
  onDownloadAllAction,
  onChooseAction,
}: {
  files: PtcEntry[];
  selected: string | null;
  summary: string | null;
  error: string | null;
  preview: Preview;
  onPreviewAction: (preview: Preview) => void;
  options: MakeOptions;
  sizeOptions: SelectFieldOption<string>[];
  navigating: boolean;
  onOptionAction: <K extends keyof MakeOptions>(key: K, value: MakeOptions[K]) => void;
  format: ImageFormat;
  onFormatAction: (format: ImageFormat) => void;
  archive: ArchiveFormat;
  onArchiveAction: (archive: ArchiveFormat) => void;
  onSelectAction: (name: string) => void;
  onDownloadAction: (name: string) => void;
  onDownloadAllAction: () => void;
  onChooseAction: () => void;
}) {
  return (
    <>
      <PanelSection title="Codes">
        <PanelField label="Layout">
          <SegmentedControl
            label="Layout"
            options={PREVIEWS}
            value={preview}
            onChangeAction={onPreviewAction}
            className="flex w-full"
          />
        </PanelField>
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

      <PanelSection title="Download">
        <PanelField label="Image format">
          <SelectField
            value={format.value}
            options={IMAGE_FORMAT_OPTIONS}
            onChangeAction={(value) => onFormatAction(IMAGE_FORMATS.find((item) => item.value === value) ?? format)}
          />
        </PanelField>
        <PanelField label="Archive">
          <SegmentedControl
            label="Archive format"
            options={ARCHIVE_OPTIONS}
            value={archive}
            onChangeAction={onArchiveAction}
            className="flex w-full"
          />
        </PanelField>
        <Button className="w-full" disabled={files.length === 0} onClick={onDownloadAllAction}>
          Download
        </Button>
      </PanelSection>

      <PanelSection
        title="Files"
        action={
          <Button variant="outline" size="sm" onClick={onChooseAction}>
            {files.length > 0 ? "Replace files" : "Choose files"}
          </Button>
        }
      >
        {files.length > 0 && (
          <ItemList
            items={files.map((file) => ({ id: file.name, label: `${file.name}.PTC` }))}
            selected={selected}
            onSelectAction={onSelectAction}
            className="font-mono text-sm"
            renderActionsAction={(item) => (
              <FileMenu
                label={item.label}
                downloadLabel="Download QR code(s)"
                selected={selected === item.id}
                onDownloadAction={() => onDownloadAction(item.id)}
              />
            )}
          />
        )}
        {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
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
  const stepperRef = useRef<HTMLDivElement>(null);
  useWheelStep(stepperRef, count > 1 && view === "navigate", (direction) =>
    onIndexAction(Math.min(Math.max(current + direction, 0), count - 1)),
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
          <div className="w-full max-w-80 space-y-2">
            <UploadDropzone
              id="ptc-file"
              accept=".ptc,.zip,.7z"
              multiple
              onFilesAction={onFilesAction}
              title="Choose .PTC files or an archive of them"
              hint="Nothing is uploaded"
            />
            {fileError && <p className="text-center text-sm text-destructive">{fileError}</p>}
          </div>
        ) : (
          <input
            ref={inputRef}
            type="file"
            accept=".ptc,.zip,.7z"
            multiple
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
          <div ref={stepperRef} className="flex items-center gap-3">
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
  onDownloadAction,
  archive,
  onArchiveAction,
  onDownloadAllAction,
  onChooseAction,
  status,
  errors,
}: {
  files: ReadFile[];
  selectedLabel: string | null;
  onSelectAction: (label: string) => void;
  onDownloadAction: (label: string) => void;
  archive: ArchiveFormat;
  onArchiveAction: (archive: ArchiveFormat) => void;
  onDownloadAllAction: () => void;
  onChooseAction: () => void;
  status: string | null;
  errors: string[];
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
      </PanelSection>
      <PanelSection title="Download">
        <PanelField label="Archive">
          <SegmentedControl
            label="Archive format"
            options={ARCHIVE_OPTIONS}
            value={archive}
            onChangeAction={onArchiveAction}
            className="flex w-full"
          />
        </PanelField>
        <Button className="w-full" onClick={onDownloadAllAction}>
          {files.length === 1 ? "Download .PTC" : "Download"}
        </Button>
      </PanelSection>
      <PanelSection
        title="Files"
        action={
          <Button variant="outline" size="sm" onClick={onChooseAction}>
            Replace files
          </Button>
        }
      >
        <ItemList
          items={files.map((file) => ({ id: file.label, label: file.label }))}
          selected={selectedLabel}
          onSelectAction={onSelectAction}
          className="font-mono text-sm"
          renderActionsAction={(item) => (
            <FileMenu
              label={item.label}
              downloadLabel="Download .PTC"
              selected={selectedLabel === item.id}
              onDownloadAction={() => onDownloadAction(item.id)}
            />
          )}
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
  progress,
  onCancelAction,
}: {
  files: ReadFile[];
  selectedLabel: string | null;
  onFilesAction: (files: File[]) => void;
  status: string | null;
  errors: string[];
  progress: ReadProgressState | null;
  onCancelAction: () => void;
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
      <div className="m-auto flex w-full max-w-80 flex-col items-center gap-3">
        {progress ? (
          <ReadProgressView progress={progress} onCancelAction={onCancelAction} />
        ) : (
          <UploadDropzone
            id="qr-images"
            accept="image/*,.zip,.7z"
            multiple
            onFilesAction={onFilesAction}
            title="Choose QR images or archives"
            hint="Merged or separate images, or a zip or 7z of them. Nothing is uploaded."
          />
        )}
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

type ReadProgressState = { file: number; files: number; done: number; total: number };

// The bar fills by the candidate boxes checked in the current file. Until those are counted it pulses.
function ReadProgressView({ progress, onCancelAction }: { progress: ReadProgressState; onCancelAction: () => void }) {
  const fileText = progress.files > 1 ? `Reading file ${progress.file + 1} of ${progress.files}` : "Reading QR codes";
  const value = progress.total > 0 ? progress.done / progress.total : null;
  return (
    <div className="w-full space-y-2 text-center">
      <p className="text-sm">{fileText}…</p>
      <ProgressBar value={value} label={fileText} />
      {value !== null && <p className="text-xs text-muted-foreground">{Math.round(value * PERCENT_SCALE)}%</p>}
      <Button variant="outline" onClick={onCancelAction}>
        Cancel
      </Button>
    </div>
  );
}

function FileMenu({
  label,
  downloadLabel,
  selected,
  onDownloadAction,
}: {
  label: string;
  downloadLabel: string;
  selected: boolean;
  onDownloadAction: () => void;
}) {
  const [open, setOpen] = useState(false);
  const visible = selected || open;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Options for ${label}`}
            className={cn(
              "mr-1 transition-opacity focus-visible:opacity-100 group-hover:opacity-100",
              visible ? "opacity-100" : "opacity-0",
            )}
          />
        }
      >
        <EllipsisVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-max">
        <DropdownMenuItem onClick={onDownloadAction}>
          <Download />
          {downloadLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function isPtcPath(path: string) {
  const base = path.split("/").pop() ?? path;
  return !path.includes(MACOS_METADATA_FOLDER) && !base.startsWith("._") && PTC_EXTENSION.test(base);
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
