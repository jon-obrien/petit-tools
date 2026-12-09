import { md5 } from "js-md5";

export const PTC_TYPES = ["PRG", "MEM", "GRP", "CHR", "SCR", "COL"] as const;
export type PtcType = (typeof PTC_TYPES)[number];

export type PtcFile = {
  name: string;
  type: PtcType;
  data: Uint8Array;
};

export class PtcError extends Error {}

const HEADER_SIZE = 48;
const MAGIC = "PX01";
const MD5_SEED = "PETITCOM";
const TYPE_CODES: Record<PtcType, number> = { PRG: 0, MEM: 1, GRP: 2, CHR: 3, SCR: 4, COL: 5 };
const TYPE_STRINGS: Record<PtcType, string> = {
  PRG: "PETC0300RPRG",
  MEM: "PETC0200RMEM",
  GRP: "PETC0100RGRP",
  CHR: "PETC0100RCHR",
  SCR: "PETC0100RSCR",
  COL: "PETC0100RCOL",
};
const FIXED_SIZES: Partial<Record<PtcType, number>> = { GRP: 49152, CHR: 8192, SCR: 8192, COL: 512, MEM: 516 };
const PRG_CHAR_COUNT_OFFSET = 56;
const PRG_CHAR_DATA_OFFSET = 60;
const PRG_MAX_CHARS = 524228;

/*
 * Common heading (48 bytes):
 * 0-3    "PX01" header
 * 4-7    Number of bytes after the MD5 hash (u32 LE)
 * 8-11   Numeric file type (u32 LE)
 * 12-19  File name (8 bytes)
 * 20-35  MD5 hash. Computed over "PETITCOM", bytes 36 to EOF
 * 36-47  File type string, e.g. "PETC0300RPRG"
 */

export function parsePtc(bytes: Uint8Array): PtcFile {
  if (bytes.length < HEADER_SIZE) throw new PtcError("File is too short to be a PTC file.");
  if (readAscii(bytes, 0, 4) !== MAGIC) throw new PtcError("Not a PTC file (missing PX01 header).");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) !== bytes.length - 36) {
    throw new PtcError("File size doesn't match its header.");
  }

  const type = PTC_TYPES.find((t) => TYPE_CODES[t] === view.getUint32(8, true));
  if (!type) throw new PtcError("Unknown file type.");

  const typeString = readAscii(bytes, 36, 12);
  if (!typeString.startsWith("PETC") || !typeString.endsWith(type)) {
    throw new PtcError("Type string doesn't match the file type.");
  }

  const data = bytes.slice(HEADER_SIZE);
  const expectedSize = FIXED_SIZES[type];
  if (expectedSize !== undefined && data.length !== expectedSize) {
    throw new PtcError(`${type} files must be ${expectedSize} bytes, got ${data.length}.`);
  }
  if (type === "PRG") checkProgramLength(bytes, view);

  const stored = toHex(bytes.subarray(20, 36));
  if (stored !== toHex(ptcChecksum(bytes.subarray(36)))) {
    throw new PtcError("Checksum doesn't match. The file may be corrupted.");
  }

  return { name: readAscii(bytes, 12, 8).replace(/\0.*$/, ""), type, data };
}

export function buildPtc(file: PtcFile): Uint8Array {
  if (!/^[\x21-\x7e]{1,8}$/.test(file.name)) {
    throw new PtcError("Names must be 1 to 8 printable ASCII characters.");
  }
  const expectedSize = FIXED_SIZES[file.type];
  if (expectedSize !== undefined && file.data.length !== expectedSize) {
    throw new PtcError(`${file.type} files must be ${expectedSize} bytes, got ${file.data.length}.`);
  }

  const bytes = new Uint8Array(HEADER_SIZE + file.data.length);
  const view = new DataView(bytes.buffer);
  writeAscii(bytes, 0, MAGIC);
  view.setUint32(4, bytes.length - 36, true);
  view.setUint32(8, TYPE_CODES[file.type], true);
  writeAscii(bytes, 12, file.name);
  writeAscii(bytes, 36, TYPE_STRINGS[file.type]);
  bytes.set(file.data, HEADER_SIZE);
  bytes.set(ptcChecksum(bytes.subarray(36)), 20);

  return bytes;
}

export function ptcChecksum(body: Uint8Array) {
  return fromHex(md5Of(body));
}

function checkProgramLength(bytes: Uint8Array, view: DataView) {
  const chars = view.getUint32(PRG_CHAR_COUNT_OFFSET, true);
  if (chars > PRG_MAX_CHARS) {
    throw new PtcError(`Programs can have at most ${PRG_MAX_CHARS} characters, this one has ${chars}.`);
  }
  if (PRG_CHAR_DATA_OFFSET + chars > bytes.length) {
    throw new PtcError("Program character count is larger than the file.");
  }
}

function md5Of(body: Uint8Array) {
  const seed = new TextEncoder().encode(MD5_SEED);
  const input = new Uint8Array(seed.length + body.length);
  input.set(seed);
  input.set(body, seed.length);

  return md5(input);
}

function readAscii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function writeAscii(bytes: Uint8Array, start: number, text: string) {
  for (let i = 0; i < text.length; i++) bytes[start + i] = text.charCodeAt(i);
}

function fromHex(hex: string) {
  return Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}
