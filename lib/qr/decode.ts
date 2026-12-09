import jsQR from "jsqr";
import { unzlibSync } from "fflate";
import { md5 } from "js-md5";
import {
  PTC_BODY_OFFSET,
  PTC_MAGIC,
  PTC_MD5_OFFSET,
  PTC_NAME_LENGTH,
  parsePtc,
  ptcChecksum,
  PTC_TYPES,
  type PtcType,
} from "@/lib/ptc/file";
import {
  FRAME_COUNT_OFFSET,
  FRAME_HEADER_SIZE,
  FRAME_INDEX_OFFSET,
  FRAME_MAGIC,
  FRAME_PAYLOAD_MD5_OFFSET,
  FRAME_STREAM_MD5_OFFSET,
  INDEX_MODULUS,
  MD5_LENGTH,
  STREAM_COMPRESSED_OFFSET,
  STREAM_HEADER_SIZE,
  STREAM_TYPE_LENGTH,
  STREAM_TYPE_OFFSET,
  STREAM_UNCOMPRESSED_OFFSET,
} from "@/lib/qr/frame";
import { containsPoint, cropScaled, findCodeBoxes, type CodeBox } from "@/lib/qr/locate";
import type { RgbaImage } from "@/lib/qr/image";

const CROP_SCALES = [2, 3, 4];
const MAX_CODES_PER_CROP = 64;
const MAX_LISTED_MISSING = 10;
const ERASE_PADDING = 10;
const WHITE = 255;
const RGBA_CHANNELS = 4;
const TYPE_PREFIX_LENGTH = 1;

export class QrSetError extends Error {}

// Each code is found by its own finder patterns, so layout, labels and order in the picture don't matter.
export function readQrFrames(image: RgbaImage): Uint8Array[] {
  const frames: Uint8Array[] = [];
  const decoded: CodeBox[] = [];
  let preferred = CROP_SCALES[0];
  for (const box of findCodeBoxes(image)) {
    const centerX = box.left + box.size / 2;
    const centerY = box.top + box.size / 2;
    if (decoded.some((other) => containsPoint(other, centerX, centerY))) continue;

    // Codes on one sheet usually share a scale, so the scale that last worked is tried first.
    const order = [preferred, ...CROP_SCALES.filter((scale) => scale !== preferred)];
    for (const scale of order) {
      const found = findCodes(cropScaled(image, box, scale)).filter(isFrame);
      if (found.length === 0) continue;
      frames.push(...found);
      decoded.push(box);
      preferred = scale;
      break;
    }
  }

  return frames;
}

export type RebuiltSet = { bytes: Uint8Array } | { error: string };

// Codes from different sets can share a picture, so they are grouped by the stream MD5 they all carry.
export function framesToPtcs(frames: Uint8Array[]): RebuiltSet[] {
  if (frames.length === 0) throw new QrSetError("No QR codes were found in the images.");

  const sets = new Map<string, Uint8Array[]>();
  for (const frame of frames) {
    if (!isFrame(frame)) throw new QrSetError("A QR code isn't part of a Petit Computer set.");
    const key = toHex(frame.subarray(FRAME_STREAM_MD5_OFFSET, FRAME_STREAM_MD5_OFFSET + MD5_LENGTH));
    sets.set(key, [...(sets.get(key) ?? []), frame]);
  }

  return [...sets.values()].map((set) => {
    try {
      return { bytes: framesToPtc(set) };
    } catch (err) {
      if (err instanceof QrSetError) return { error: err.message };
      throw err;
    }
  });
}

function framesToPtc(frames: Uint8Array[]): Uint8Array {
  const countByte = frames[0][FRAME_COUNT_OFFSET];
  const seen = new Set<string>();
  const occurrences = new Map<number, number>();
  const bySlot = new Map<number, Uint8Array>();
  let highest = 0;
  for (const frame of frames) {
    if (!isFrame(frame)) throw new QrSetError("A QR code isn't part of a Petit Computer set.");
    if (frame[FRAME_COUNT_OFFSET] !== countByte) throw new QrSetError("The QR codes come from different sets.");
    const payloadMd5 = frame.subarray(FRAME_PAYLOAD_MD5_OFFSET, FRAME_PAYLOAD_MD5_OFFSET + MD5_LENGTH);
    if (toHex(payloadMd5) !== md5(frame.subarray(FRAME_HEADER_SIZE))) {
      throw new QrSetError("A QR code is damaged. Try a clearer image.");
    }
    const key = toHex(frame);
    if (seen.has(key)) continue;
    seen.add(key);

    // The index is stored modulo 256. Codes sharing a stored index are placed in the order they were read.
    const stored = frame[FRAME_INDEX_OFFSET];
    const repeat = occurrences.get(stored) ?? 0;
    occurrences.set(stored, repeat + 1);
    const slot = (stored === 0 ? INDEX_MODULUS : stored) + repeat * INDEX_MODULUS;
    bySlot.set(slot, frame);
    highest = Math.max(highest, slot);
  }

  let count = countByte === 0 ? INDEX_MODULUS : countByte;
  while (count < highest) count += INDEX_MODULUS;

  const missing: number[] = [];
  for (let i = 1; i <= count; i++) if (!bySlot.has(i)) missing.push(i);
  if (missing.length > 0) {
    const shown =
      missing.slice(0, MAX_LISTED_MISSING).join(", ") + (missing.length > MAX_LISTED_MISSING ? ", ..." : "");
    throw new QrSetError(`Missing QR code${missing.length > 1 ? "s" : ""} ${shown} of ${count}.`);
  }

  const stream = concat(Array.from({ length: count }, (_, i) => bySlot.get(i + 1)!.subarray(FRAME_HEADER_SIZE)));
  if (toHex(bySlot.get(1)!.subarray(FRAME_STREAM_MD5_OFFSET, FRAME_STREAM_MD5_OFFSET + MD5_LENGTH)) !== md5(stream)) {
    throw new QrSetError("The QR set is damaged. Try a clearer image.");
  }

  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const compressedLength = view.getUint32(STREAM_COMPRESSED_OFFSET, true);
  const uncompressedLength = view.getUint32(STREAM_UNCOMPRESSED_OFFSET, true);
  if (stream.length < STREAM_HEADER_SIZE + compressedLength) throw new QrSetError("The QR set is incomplete.");

  const body = unzlibSync(stream.subarray(STREAM_HEADER_SIZE, STREAM_HEADER_SIZE + compressedLength));
  if (body.length !== uncompressedLength) throw new QrSetError("The QR set data is corrupted.");

  const typeTag = stream.subarray(STREAM_TYPE_OFFSET, STREAM_TYPE_OFFSET + STREAM_TYPE_LENGTH);
  const typeName = new TextDecoder("ascii").decode(typeTag).slice(TYPE_PREFIX_LENGTH) as PtcType;
  const typeCode = PTC_TYPES.indexOf(typeName);
  if (typeCode < 0) throw new QrSetError("Unknown file type in the QR set.");

  const bytes = new Uint8Array(PTC_BODY_OFFSET + body.length);
  const out = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode(PTC_MAGIC), 0);
  out.setUint32(4, body.length, true);
  out.setUint32(8, typeCode, true);
  bytes.set(stream.subarray(0, PTC_NAME_LENGTH), 12);
  bytes.set(ptcChecksum(body), PTC_MD5_OFFSET);
  bytes.set(body, PTC_BODY_OFFSET);
  parsePtc(bytes);

  return bytes;
}

function isFrame(bytes: Uint8Array) {
  return bytes.length >= FRAME_HEADER_SIZE && FRAME_MAGIC.every((byte, i) => bytes[i] === byte);
}

function findCodes(image: RgbaImage): Uint8Array[] {
  const data = new Uint8ClampedArray(image.data);
  const frames: Uint8Array[] = [];
  for (let pass = 0; pass < MAX_CODES_PER_CROP; pass++) {
    const code = jsQR(data, image.width, image.height, { inversionAttempts: "attemptBoth" });
    if (!code) break;
    frames.push(Uint8Array.from(code.binaryData));
    eraseArea(data, image.width, image.height, code.location);
  }

  return frames;
}

function eraseArea(data: Uint8ClampedArray, width: number, height: number, location: { topLeftCorner: { x: number; y: number }; topRightCorner: { x: number; y: number }; bottomLeftCorner: { x: number; y: number }; bottomRightCorner: { x: number; y: number } }) {
  const points = [location.topLeftCorner, location.topRightCorner, location.bottomLeftCorner, location.bottomRightCorner];
  const pad = ERASE_PADDING;
  const x0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p.x))) - pad);
  const x1 = Math.min(width, Math.ceil(Math.max(...points.map((p) => p.x))) + pad);
  const y0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p.y))) - pad);
  const y1 = Math.min(height, Math.ceil(Math.max(...points.map((p) => p.y))) + pad);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * RGBA_CHANNELS;
      data[i] = data[i + 1] = data[i + 2] = WHITE;
    }
  }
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
