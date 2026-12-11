"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppDialog } from "@/components/app-dialog";
import { CheckboxMark } from "@/components/checkbox";
import { FileTypeBadge } from "@/components/file-type-badge";
import { PanelField, PanelSlider } from "@/components/panel-section";
import { PixelatedImage } from "@/components/pixelated-image";
import { SegmentedControl, type SegmentedOption } from "@/components/segmented-control";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { SwitchField } from "@/components/switch-field";
import { Button } from "@/components/ui/button";
import { ARCHIVE_FORMATS, archiveExtension, createArchive, type ArchiveFormat } from "@/lib/archive/archive";
import { downloadBlob } from "@/lib/download";
import { useArrowStep } from "@/lib/use-arrow-step";
import { useWheelStep } from "@/lib/use-wheel-step";
import { IMAGE_FORMATS, type ImageFormat } from "@/lib/qr/canvas";
import { qrImagesFor, qrPreviewsFor, type QrExportView, type QrPreviewImage } from "@/lib/qr/export";
import {
  DEFAULT_PER_ROW,
  DEFAULT_ZOOM,
  ECC_LABELS,
  ECC_LEVELS,
  MAX_PER_ROW,
  MIN_PER_ROW,
  SIZE_PRESETS,
  ZOOM_LEVELS,
  sideLength,
  type EccLevel,
} from "@/lib/qr/layout";
import type { PtcType } from "@/lib/ptc/file";

type ExportKind = "project" | "qr";
type CodesMode = "grid" | "step";

export type ExportFile = { name: string; type: PtcType; bytes: Uint8Array };

const DEFAULT_ECC: EccLevel = "M";
// Drawn at the default zoom, so the preview is scaled down rather than up.
const PREVIEW_ZOOM = 2;
const PREVIEW_DELAY_MS = 150;

const KIND_OPTIONS: SegmentedOption<ExportKind>[] = [
  { value: "project", label: "Project files" },
  { value: "qr", label: "QR codes" },
];

const VIEW_OPTIONS: SegmentedOption<QrExportView>[] = [
  { value: "merged", label: "Merged" },
  { value: "singles", label: "Singles" },
];

const ARCHIVE_OPTIONS: SegmentedOption<ArchiveFormat>[] = ARCHIVE_FORMATS.map((format) => ({
  value: format.value,
  label: format.label,
}));

const CODES_MODE_OPTIONS: SegmentedOption<CodesMode>[] = [
  { value: "grid", label: "Grid" },
  { value: "step", label: "Step through" },
];

const ZOOM_OPTIONS: SelectFieldOption<string>[] = ZOOM_LEVELS.map((zoom) => ({
  value: String(zoom),
  label: `${zoom}×`,
}));

const SIZE_OPTIONS: SelectFieldOption<string>[] = [
  { value: "auto", label: "Automatic (smallest that fits)" },
  ...SIZE_PRESETS.map(({ label, version }) => ({
    value: String(version),
    label: `${label} (${sideLength(version)}×${sideLength(version)})`,
  })),
];

const ECC_OPTIONS: SelectFieldOption<string>[] = ECC_LEVELS.map((level) => ({
  value: level,
  label: ECC_LABELS[level],
}));

const FORMAT_OPTIONS: SelectFieldOption<string>[] = IMAGE_FORMATS.map((format) => ({
  value: format.value,
  label: `${format.label} (.${format.extension})`,
}));

// Downloads the chosen files of one project, either as .PTC files in a zip or as QR images in a zip.
// QR options match the QR tools' Make tab. Every file starts selected.
export function ExportDialog({
  open,
  onOpenChangeAction,
  projectName,
  files,
}: {
  open: boolean;
  onOpenChangeAction: (open: boolean) => void;
  projectName: string;
  files: ExportFile[];
}) {
  const [kind, setKind] = useState<ExportKind>("project");
  const [archive, setArchive] = useState<ArchiveFormat>("zip");
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [size, setSize] = useState("auto");
  const [ecc, setEcc] = useState<EccLevel>(DEFAULT_ECC);
  const [perRow, setPerRow] = useState(DEFAULT_PER_ROW);
  const [numbering, setNumbering] = useState(true);
  const [showName, setShowName] = useState(true);
  const [formatValue, setFormatValue] = useState<string>(IMAGE_FORMATS[0].value);
  const [view, setView] = useState<QrExportView>("merged");
  const [codesMode, setCodesMode] = useState<CodesMode>("grid");
  const [step, setStep] = useState(0);
  const [previews, setPreviews] = useState<QrPreviewImage[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const selectedFiles = useMemo(() => files.filter((file) => !excluded.has(file.name)), [files, excluded]);
  const qrSettings = useMemo(
    () => ({
      ecc,
      version: size === "auto" ? null : Number(size),
      layout: { zoom, numbering, showName },
      perRow,
      view,
    }),
    [ecc, size, zoom, numbering, showName, perRow, view],
  );

  useEffect(() => {
    if (kind !== "qr") return;
    const timer = window.setTimeout(() => {
      try {
        const layout = { ...qrSettings.layout, zoom: PREVIEW_ZOOM };
        setPreviews(selectedFiles.flatMap((file) => qrPreviewsFor(file.bytes, { ...qrSettings, layout })));
        setPreviewError(null);
      } catch (err) {
        setPreviews([]);
        setPreviewError(err instanceof Error ? err.message : "The preview couldn't be drawn.");
      }
    }, PREVIEW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [kind, selectedFiles, qrSettings]);

  const current = Math.min(step, Math.max(previews.length - 1, 0));
  const preview = previews[current];
  const showGrid = view === "singles" && codesMode === "grid";
  const previewRef = useRef<HTMLDivElement>(null);
  const lastIndex = previews.length - 1;
  useWheelStep(previewRef, previews.length > 1 && !showGrid, (direction) =>
    setStep((value) => Math.min(Math.max(value + direction, 0), lastIndex)),
  );
  useArrowStep(previews.length > 1 && !showGrid, (direction) =>
    setStep((value) => Math.min(Math.max(value + direction, 0), lastIndex)),
  );

  function toggleFile(name: string) {
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function exportProject() {
    const extension = archiveExtension(archive);
    if (kind === "project") {
      const entries = Object.fromEntries(selectedFiles.map((file) => [file.name, file.bytes]));
      downloadBlob(new Blob([new Uint8Array(await createArchive(entries, archive))]), `${projectName}.${extension}`);
      return;
    }

    const format: ImageFormat = IMAGE_FORMATS.find((item) => item.value === formatValue) ?? IMAGE_FORMATS[0];
    const images: Record<string, Uint8Array> = {};
    for (const file of selectedFiles) Object.assign(images, await qrImagesFor(file.bytes, { ...qrSettings, format }));
    downloadBlob(new Blob([new Uint8Array(await createArchive(images, archive))]), `${projectName}_qr.${extension}`);
  }

  return (
    <AppDialog
      open={open}
      onOpenChangeAction={onOpenChangeAction}
      title="Download project"
      description={
        kind === "project"
          ? "Choose the files to include. They are downloaded as one archive."
          : "Choose the files to include. Their QR codes are downloaded as one archive of images."
      }
      confirmLabel="Download"
      confirmDisabled={selectedFiles.length === 0}
      className="max-h-[85dvh] overflow-y-auto pr-4 sm:max-w-3xl"
      onConfirmAction={exportProject}
    >
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="space-y-4 md:w-64 md:shrink-0">
          <PanelField label="Format">
            <SegmentedControl
              label="Export format"
              options={KIND_OPTIONS}
              value={kind}
              onChangeAction={setKind}
              className="flex w-full"
            />
          </PanelField>
          <PanelField label="Archive">
            <SegmentedControl
              label="Archive format"
              options={ARCHIVE_OPTIONS}
              value={archive}
              onChangeAction={setArchive}
              className="flex w-full"
            />
          </PanelField>
          {kind === "qr" && (
            <>
              <PanelField label="Zoom">
                <SelectField
                  value={String(zoom)}
                  options={ZOOM_OPTIONS}
                  onChangeAction={(value) => setZoom(Number(value))}
                />
              </PanelField>
              <PanelField label="Size">
                <SelectField value={size} options={SIZE_OPTIONS} onChangeAction={setSize} />
              </PanelField>
              <PanelField label="Correction">
                <SelectField value={ecc} options={ECC_OPTIONS} onChangeAction={(value) => setEcc(value as EccLevel)} />
              </PanelField>
              <PanelField label="Layout">
                <SegmentedControl
                  label="QR layout"
                  options={VIEW_OPTIONS}
                  value={view}
                  onChangeAction={(value) => {
                    setView(value);
                    setStep(0);
                  }}
                  className="flex w-full"
                />
              </PanelField>
              <PanelSlider
                label="QR codes per row"
                value={perRow}
                min={MIN_PER_ROW}
                max={MAX_PER_ROW}
                disabled={view === "singles"}
                onChangeAction={setPerRow}
              />
              <SwitchField id="export-numbering" label="Numbering" checked={numbering} onChangeAction={setNumbering} />
              <SwitchField id="export-show-name" label="Program name" checked={showName} onChangeAction={setShowName} />
              <PanelField label="Image format">
                <SelectField value={formatValue} options={FORMAT_OPTIONS} onChangeAction={setFormatValue} />
              </PanelField>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 border p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              {selectedFiles.length} of {files.length} selected
            </span>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setExcluded(new Set())}>
                All
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setExcluded(new Set(files.map((file) => file.name)))}>
                None
              </Button>
            </div>
          </div>

          <div className="grid max-h-56 content-start gap-2 overflow-y-auto pr-3 sm:grid-cols-2">
            {files.map((file) => {
              const checked = !excluded.has(file.name);
              return (
                <button
                  key={file.name}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleFile(file.name)}
                  className="flex min-w-0 items-center gap-2 border px-2 py-1.5 text-left text-sm hover:bg-accent"
                >
                  <CheckboxMark checked={checked} />
                  <FileTypeBadge type={file.type} />
                  <span className="min-w-0 truncate font-mono">{file.name}</span>
                </button>
              );
            })}
          </div>

          {kind === "qr" && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">Preview</span>
                {view === "singles" && (
                  <SegmentedControl
                    label="Preview mode"
                    options={CODES_MODE_OPTIONS}
                    value={codesMode}
                    onChangeAction={setCodesMode}
                  />
                )}
              </div>
              {previewError && <p className="text-sm text-destructive">{previewError}</p>}
              {!previewError && selectedFiles.length === 0 && (
                <p className="text-sm text-muted-foreground">Select a file to preview its QR codes.</p>
              )}
              {!previewError && selectedFiles.length > 0 && showGrid && (
                <div className="grid h-64 grid-cols-3 content-start gap-2 overflow-y-auto border p-2 pr-4 md:h-80 md:grid-cols-4">
                  {previews.map((item) => (
                    <div key={item.label} className="relative aspect-square">
                      <PixelatedImage
                        src={item.src}
                        alt={item.label}
                        width={item.width}
                        height={item.height}
                        pixelated={false}
                        className="size-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              )}
              {!previewError && selectedFiles.length > 0 && !showGrid && preview && (
                <div className="flex flex-col gap-2">
                  <div ref={previewRef} className="relative h-64 border bg-muted/30 md:h-80">
                    <PixelatedImage
                      src={preview.src}
                      alt={preview.label}
                      width={preview.width}
                      height={preview.height}
                      pixelated={false}
                      className="absolute inset-0 size-full object-contain p-2"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-mono text-muted-foreground">{preview.label}</span>
                    {previews.length > 1 && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Previous"
                          disabled={current === 0}
                          onClick={() => setStep(current - 1)}
                        >
                          <ChevronLeft />
                        </Button>
                        <span className="min-w-14 text-center tabular-nums">
                          {current + 1} / {previews.length}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Next"
                          disabled={current === previews.length - 1}
                          onClick={() => setStep(current + 1)}
                        >
                          <ChevronRight />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {!previewError && selectedFiles.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  This preview is scaled down, so it may look blurry. The download is full quality.
                  {!showGrid && previews.length > 1 && " Scroll over the preview or use the arrows to change it."}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
