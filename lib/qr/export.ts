import { parsePtc } from "@/lib/ptc/file";
import { canvasToBlob, renderCell, renderMerged, type ImageFormat } from "@/lib/qr/canvas";
import { autoVersion, ptcToQrSet } from "@/lib/qr/encode";
import type { EccLevel, QrLayout } from "@/lib/qr/layout";

export type QrExportView = "merged" | "singles";

export type QrExportOptions = {
  ecc: EccLevel;
  // null picks the smallest size that fits the file.
  version: number | null;
  layout: QrLayout;
  perRow: number;
  format: ImageFormat;
  view: QrExportView;
};

export type QrPreviewImage = { label: string; src: string; width: number; height: number };

function previewOf(label: string, canvas: HTMLCanvasElement): QrPreviewImage {
  return { label, src: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
}

// The same images as qrImagesFor, as PNG data URLs for showing on screen.
export function qrPreviewsFor(ptc: Uint8Array, options: Omit<QrExportOptions, "format">): QrPreviewImage[] {
  const { name } = parsePtc(ptc);
  const version = options.version ?? autoVersion(ptc, options.ecc);
  const set = ptcToQrSet(ptc, { ecc: options.ecc, version });

  if (options.view === "merged") {
    return [previewOf(name, renderMerged(set, options.layout, options.perRow, name))];
  }

  return set.map((modules, index) =>
    previewOf(`${name} ${index + 1}`, renderCell(modules, options.layout, index, set.length, name)),
  );
}

// Renders one PTC file as QR images: one merged image, or one image per code.
// Keys are image file names, values are the encoded image bytes.
export async function qrImagesFor(ptc: Uint8Array, options: QrExportOptions): Promise<Record<string, Uint8Array>> {
  const { name } = parsePtc(ptc);
  const version = options.version ?? autoVersion(ptc, options.ecc);
  const set = ptcToQrSet(ptc, { ecc: options.ecc, version });
  const extension = options.format.extension;

  if (options.view === "merged") {
    const blob = await canvasToBlob(renderMerged(set, options.layout, options.perRow, name), options.format);

    return { [`${name}_merged.${extension}`]: new Uint8Array(await blob.arrayBuffer()) };
  }

  const images: Record<string, Uint8Array> = {};
  for (const [index, modules] of set.entries()) {
    const blob = await canvasToBlob(renderCell(modules, options.layout, index, set.length, name), options.format);
    images[`${name}#${index + 1}.${extension}`] = new Uint8Array(await blob.arrayBuffer());
  }

  return images;
}
