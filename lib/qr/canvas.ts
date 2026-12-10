import type { RgbaImage } from "@/lib/qr/image";
import type { QrModules } from "@/lib/qr/encode";
import { CAPTION_LINE_HEIGHT, MERGED_HEADER_HEIGHT, QUIET_MODULES, cellSize, type QrLayout } from "@/lib/qr/layout";

const CAPTION_FONT = 12;
const HEADER_FONT = 14;
const MAX_IMAGE_QUALITY = 1;

export function renderCell(modules: QrModules, layout: QrLayout, index: number, total: number, name: string) {
  const { width, height } = cellSize(modules.size, layout);
  const canvas = createCanvas(width, height);
  drawCell(canvas, modules, 0, 0, layout, { index, total, name });

  return canvas;
}

export function renderMerged(sets: QrModules[], layout: QrLayout, perRow: number, name: string) {
  const cols = Math.min(sets.length, perRow);
  const rows = Math.ceil(sets.length / cols);
  const cellLayout = { ...layout, showName: false };
  const { width, height } = cellSize(sets[0].size, cellLayout);
  const headerHeight = layout.showName ? MERGED_HEADER_HEIGHT : 0;
  const canvas = createCanvas(cols * width, headerHeight + rows * height);
  const ctx = canvas.getContext("2d")!;
  if (layout.showName) {
    ctx.font = `600 ${HEADER_FONT}px system-ui, sans-serif`;
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, canvas.width / 2, MERGED_HEADER_HEIGHT / 2);
  }
  sets.forEach((modules, i) =>
    drawCell(canvas, modules, (i % cols) * width, headerHeight + Math.floor(i / cols) * height, cellLayout, {
      index: i,
      total: sets.length,
      name: null,
    }),
  );

  return canvas;
}

export const IMAGE_FORMATS = [
  { value: "image/png", label: "PNG", extension: "png" },
  { value: "image/jpeg", label: "JPEG", extension: "jpg" },
  { value: "image/webp", label: "WebP", extension: "webp" },
] as const;

export type ImageFormat = (typeof IMAGE_FORMATS)[number];

export function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat = IMAGE_FORMATS[0]) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== format.value) {
          reject(new Error(`This browser can't export ${format.label} images. Choose another format.`));
          return;
        }
        resolve(blob);
      },
      format.value,
      MAX_IMAGE_QUALITY,
    );
  });
}

export async function fileToRgba(file: File): Promise<RgbaImage> {
  const bitmap = await createImageBitmap(file);
  const canvas = createCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  return { data, width: canvas.width, height: canvas.height };
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);

  return canvas;
}

function drawCell(
  canvas: HTMLCanvasElement,
  modules: QrModules,
  left: number,
  top: number,
  layout: QrLayout,
  caption: { index: number; total: number; name: string | null },
) {
  const { zoom, numbering, showName } = layout;
  const { width } = cellSize(modules.size, layout);
  const ctx = canvas.getContext("2d")!;
  const origin = QUIET_MODULES * zoom;
  ctx.fillStyle = "#000";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.data[y * modules.size + x]) {
        ctx.fillRect(left + origin + x * zoom, top + origin + y * zoom, zoom, zoom);
      }
    }
  }

  ctx.fillStyle = "#000";
  ctx.font = `${CAPTION_FONT}px system-ui, sans-serif`;
  ctx.textBaseline = "middle";
  const nameY = top + width + CAPTION_LINE_HEIGHT / 2;
  const numberY = numbering && showName ? nameY + CAPTION_LINE_HEIGHT : nameY;
  if (showName && caption.name) {
    ctx.textAlign = "left";
    ctx.fillText(caption.name, left + origin, nameY);
  }
  if (numbering) {
    ctx.textAlign = "center";
    ctx.fillText(`${caption.index + 1}/${caption.total}`, left + width / 2, numberY);
  }
}
