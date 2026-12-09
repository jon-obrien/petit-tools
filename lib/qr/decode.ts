import jsQR from "jsqr";
import { unzlibSync } from "fflate";
import { md5 } from "js-md5";
import { parsePtc, ptcChecksum, PTC_TYPES, type PtcType } from "@/lib/ptc/file";
import { CAPTION_HEIGHT, MERGED_HEADER_HEIGHT } from "@/lib/qr/layout";

const FRAME_HEADER_SIZE = 36;
const MIN_CELL = 40;
const MAX_GRID_COLUMNS = 10;
const GRID_SEARCH_STEP = 4;
const GRID_SEARCH_MAX_CELL = 300;

export type RgbaImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export class QrSetError extends Error {}

export function readQrFrames(image: RgbaImage): Uint8Array[] {
  const grid = readGrid(image);

  return grid.length > 0 ? grid : findCodes(image).filter(isFrame);
}

export function framesToPtc(frames: Uint8Array[]): Uint8Array {
  if (frames.length === 0) throw new QrSetError("No QR codes were found in the images.");

  const countByte = frames[0][3];
  const seen = new Set<string>();
  const occurrences = new Map<number, number>();
  const bySlot = new Map<number, Uint8Array>();
  let highest = 0;
  for (const frame of frames) {
    if (!isFrame(frame)) throw new QrSetError("A QR code isn't part of a Petit Computer set.");
    if (frame[3] !== countByte) throw new QrSetError("The QR codes come from different sets.");
    if (toHex(frame.subarray(4, 20)) !== md5(frame.subarray(FRAME_HEADER_SIZE))) {
      throw new QrSetError("A QR code is damaged. Try a clearer image.");
    }
    const key = toHex(frame);
    if (seen.has(key)) continue;
    seen.add(key);

    // The index is stored modulo 256. Codes sharing a stored index are placed in the order they were read.
    const stored = frame[2];
    const repeat = occurrences.get(stored) ?? 0;
    occurrences.set(stored, repeat + 1);
    const slot = (stored === 0 ? 256 : stored) + repeat * 256;
    bySlot.set(slot, frame);
    highest = Math.max(highest, slot);
  }

  let count = countByte === 0 ? 256 : countByte;
  while (count < highest) count += 256;

  const missing: number[] = [];
  for (let i = 1; i <= count; i++) if (!bySlot.has(i)) missing.push(i);
  if (missing.length > 0) {
    const shown = missing.slice(0, 10).join(", ") + (missing.length > 10 ? ", ..." : "");
    throw new QrSetError(`Missing QR code${missing.length > 1 ? "s" : ""} ${shown} of ${count}.`);
  }

  const stream = concat(Array.from({ length: count }, (_, i) => bySlot.get(i + 1)!.subarray(FRAME_HEADER_SIZE)));
  if (toHex(bySlot.get(1)!.subarray(20, 36)) !== md5(stream)) {
    throw new QrSetError("The QR set is damaged. Try a clearer image.");
  }

  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const compressedLength = view.getUint32(12, true);
  const uncompressedLength = view.getUint32(16, true);
  if (stream.length < 20 + compressedLength) throw new QrSetError("The QR set is incomplete.");

  const body = unzlibSync(stream.subarray(20, 20 + compressedLength));
  if (body.length !== uncompressedLength) throw new QrSetError("The QR set data is corrupted.");

  const typeName = new TextDecoder("ascii").decode(stream.subarray(8, 12)).slice(1) as PtcType;
  const typeCode = PTC_TYPES.indexOf(typeName);
  if (typeCode < 0) throw new QrSetError("Unknown file type in the QR set.");

  const bytes = new Uint8Array(36 + body.length);
  const out = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("PX01"), 0);
  out.setUint32(4, body.length, true);
  out.setUint32(8, typeCode, true);
  bytes.set(stream.subarray(0, 8), 12);
  bytes.set(ptcChecksum(body), 20);
  bytes.set(body, 36);
  parsePtc(bytes);

  return bytes;
}

function isFrame(bytes: Uint8Array) {
  return bytes.length >= FRAME_HEADER_SIZE && bytes[0] === 0x50 && bytes[1] === 0x54;
}

function readGrid(image: RgbaImage): Uint8Array[] {
  let best: Uint8Array[] = [];
  for (let cols = 1; cols <= MAX_GRID_COLUMNS; cols++) {
    if (image.width % cols !== 0) continue;

    const cellWidth = image.width / cols;
    if (cellWidth < MIN_CELL) continue;
    for (const cellHeight of [cellWidth, cellWidth + CAPTION_HEIGHT]) {
      for (const top of findGridTops(image, cellWidth, cellHeight)) {
        const frames = scanGrid(image, cols, cellWidth, cellHeight, top);
        if (frames.length > best.length) best = frames;
      }
    }
  }

  return best;
}

function findGridTops(image: RgbaImage, cellWidth: number, cellHeight: number): number[] {
  const tops = [0, MERGED_HEADER_HEIGHT].filter((top) => decodesAt(image, cellWidth, cellHeight, top));
  if (tops.length > 0 || cellWidth > GRID_SEARCH_MAX_CELL) return tops;
  for (let top = GRID_SEARCH_STEP; top < cellHeight; top += GRID_SEARCH_STEP) {
    if (decodesAt(image, cellWidth, cellHeight, top)) return [top];
  }

  return [];
}

function decodesAt(image: RgbaImage, cellWidth: number, cellHeight: number, top: number) {
  return findCodes(cropCell(image, 0, top, cellWidth, cellHeight)).some(isFrame);
}

function scanGrid(image: RgbaImage, cols: number, cellWidth: number, cellHeight: number, top: number): Uint8Array[] {
  const frames: Uint8Array[] = [];
  for (let y = top; y < image.height; y += cellHeight) {
    for (let col = 0; col < cols; col++) {
      frames.push(...findCodes(cropCell(image, col * cellWidth, y, cellWidth, cellHeight)).filter(isFrame));
    }
  }

  return frames;
}

function findCodes(image: RgbaImage): Uint8Array[] {
  const data = new Uint8ClampedArray(image.data);
  const frames: Uint8Array[] = [];
  for (let pass = 0; pass < 64; pass++) {
    const code = jsQR(data, image.width, image.height, { inversionAttempts: "attemptBoth" });
    if (!code) break;
    frames.push(Uint8Array.from(code.binaryData));
    eraseArea(data, image.width, image.height, code.location);
  }

  return frames;
}

function eraseArea(data: Uint8ClampedArray, width: number, height: number, location: { topLeftCorner: { x: number; y: number }; topRightCorner: { x: number; y: number }; bottomLeftCorner: { x: number; y: number }; bottomRightCorner: { x: number; y: number } }) {
  const points = [location.topLeftCorner, location.topRightCorner, location.bottomLeftCorner, location.bottomRightCorner];
  const pad = 10;
  const x0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p.x))) - pad);
  const x1 = Math.min(width, Math.ceil(Math.max(...points.map((p) => p.x))) + pad);
  const y0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p.y))) - pad);
  const y1 = Math.min(height, Math.ceil(Math.max(...points.map((p) => p.y))) + pad);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
    }
  }
}

function cropCell(image: RgbaImage, left: number, top: number, width: number, height: number): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const rows = Math.max(0, Math.min(height, image.height - top));
  const cols = Math.max(0, Math.min(width, image.width - left));
  for (let y = 0; y < rows; y++) {
    const source = ((top + y) * image.width + left) * 4;
    data.set(image.data.subarray(source, source + cols * 4), y * width * 4);
  }

  return { data, width, height };
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }

  return out;
}
