import QRCode from "qrcode";
import { zlibSync } from "fflate";
import { md5 } from "js-md5";
import {
  PTC_BODY_OFFSET,
  PTC_NAME_LENGTH,
  PTC_NAME_OFFSET,
  PTC_TYPE_TAG_LENGTH,
  PTC_TYPE_TAG_OFFSET,
  parsePtc,
} from "@/lib/ptc/file";
import {
  FRAME_HEADER_SIZE,
  FRAME_INDEX_OFFSET,
  FRAME_MAGIC,
  FRAME_PAYLOAD_MD5_OFFSET,
  FRAME_STREAM_MD5_OFFSET,
  INDEX_MODULUS,
  STREAM_COMPRESSED_OFFSET,
  STREAM_HEADER_SIZE,
  STREAM_TYPE_OFFSET,
  STREAM_UNCOMPRESSED_OFFSET,
} from "@/lib/qr/frame";
import { DEFAULT_VERSION, SIZE_PRESETS, type EccLevel } from "@/lib/qr/layout";

const MAX_CAPACITY_SEARCH = 3000;
const MIN_PAYLOAD_SIZE = 1;
const ZLIB_LEVEL = 9;

export type QrModules = {
  size: number;
  data: Uint8Array;
};

export type EncodeOptions = {
  ecc?: EccLevel;
  version?: number;
};

const capacityCache = new Map<string, number>();

export function byteCapacity(version: number, ecc: EccLevel) {
  const key = `${version}${ecc}`;
  const cached = capacityCache.get(key);
  if (cached !== undefined) return cached;

  const fits = (length: number) => {
    try {
      QRCode.create([{ data: new Uint8Array(length), mode: "byte" }], { version, errorCorrectionLevel: ecc });
      return true;
    } catch {
      return false;
    }
  };
  let low = 0;
  let high = MAX_CAPACITY_SEARCH;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  capacityCache.set(key, low);

  return low;
}

export function payloadSize(version: number, ecc: EccLevel) {
  const size = byteCapacity(version, ecc) - FRAME_HEADER_SIZE;
  if (size < MIN_PAYLOAD_SIZE) {
    throw new Error(
      "This size is too small for the chosen correction level. Pick a larger size or a lower correction level.",
    );
  }

  return size;
}

export function ptcToStream(ptc: Uint8Array): Uint8Array {
  parsePtc(ptc);
  const body = ptc.subarray(PTC_BODY_OFFSET);
  const compressed = zlibSync(body, { level: ZLIB_LEVEL });

  const stream = new Uint8Array(STREAM_HEADER_SIZE + compressed.length);
  const view = new DataView(stream.buffer);
  stream.set(ptc.subarray(PTC_NAME_OFFSET, PTC_NAME_OFFSET + PTC_NAME_LENGTH), 0);
  const typeTag = PTC_BODY_OFFSET + PTC_TYPE_TAG_OFFSET;
  stream.set(ptc.subarray(typeTag, typeTag + PTC_TYPE_TAG_LENGTH), STREAM_TYPE_OFFSET);
  view.setUint32(STREAM_COMPRESSED_OFFSET, compressed.length, true);
  view.setUint32(STREAM_UNCOMPRESSED_OFFSET, body.length, true);
  stream.set(compressed, STREAM_HEADER_SIZE);

  return stream;
}

export function autoVersion(ptc: Uint8Array, ecc: EccLevel): number {
  const streamLength = ptcToStream(ptc).length;
  let best: { version: number; count: number } = { version: SIZE_PRESETS[0].version, count: Infinity };
  for (const { version } of SIZE_PRESETS) {
    const count = Math.ceil(streamLength / payloadSize(version, ecc));
    if (count < best.count) best = { version, count };
  }

  return best.version;
}

export function ptcToFrames(ptc: Uint8Array, options: EncodeOptions = {}): Uint8Array[] {
  const ecc = options.ecc ?? "M";
  const version = options.version ?? DEFAULT_VERSION;
  const size = payloadSize(version, ecc);

  const stream = ptcToStream(ptc);
  const payloads: Uint8Array[] = [];
  for (let offset = 0; offset < stream.length; offset += size) {
    payloads.push(stream.subarray(offset, offset + size));
  }

  const total = payloads.length;
  const streamDigest = new Uint8Array(md5.arrayBuffer(stream));

  return payloads.map((payload, index) => {
    const frame = new Uint8Array(FRAME_HEADER_SIZE + payload.length);
    frame.set(FRAME_MAGIC, 0);
    frame.set([(index + 1) % INDEX_MODULUS, total % INDEX_MODULUS], FRAME_INDEX_OFFSET);
    frame.set(new Uint8Array(md5.arrayBuffer(payload)), FRAME_PAYLOAD_MD5_OFFSET);
    frame.set(streamDigest, FRAME_STREAM_MD5_OFFSET);
    frame.set(payload, FRAME_HEADER_SIZE);

    return frame;
  });
}

export function frameToModules(frame: Uint8Array, options: EncodeOptions = {}): QrModules {
  const qr = QRCode.create([{ data: frame, mode: "byte" }], {
    version: options.version ?? DEFAULT_VERSION,
    errorCorrectionLevel: options.ecc ?? "M",
  });

  return { size: qr.modules.size, data: qr.modules.data };
}

export function ptcToQrSet(ptc: Uint8Array, options: EncodeOptions = {}): QrModules[] {
  return ptcToFrames(ptc, options).map((frame) => frameToModules(frame, options));
}
