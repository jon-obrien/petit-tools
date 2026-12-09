import QRCode from "qrcode";
import { zlibSync } from "fflate";
import { md5 } from "js-md5";
import { parsePtc } from "@/lib/ptc/file";
import { DEFAULT_VERSION, SIZE_PRESETS, type EccLevel } from "@/lib/qr/layout";

const FRAME_HEADER_SIZE = 36;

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
  let high = 3000;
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
  if (size < 1) {
    throw new Error("This size is too small for the chosen correction level. Pick a larger size or a lower correction level.");
  }

  return size;
}

export function ptcToStream(ptc: Uint8Array): Uint8Array {
  parsePtc(ptc);
  const body = ptc.subarray(36);
  const compressed = zlibSync(body, { level: 9 });

  const stream = new Uint8Array(20 + compressed.length);
  const view = new DataView(stream.buffer);
  stream.set(ptc.subarray(12, 20), 0);
  stream.set(ptc.subarray(44, 48), 8);
  view.setUint32(12, compressed.length, true);
  view.setUint32(16, body.length, true);
  stream.set(compressed, 20);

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
    frame.set([0x50, 0x54, (index + 1) & 0xff, total & 0xff], 0);
    frame.set(new Uint8Array(md5.arrayBuffer(payload)), 4);
    frame.set(streamDigest, 20);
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
