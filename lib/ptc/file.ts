import { md5 } from "js-md5";
import { decodeMem, encodeMem } from "@/lib/viewers/mem";

export const PTC_TYPES = ["PRG", "MEM", "GRP", "CHR", "SCR", "COL"] as const;
export type PtcType = (typeof PTC_TYPES)[number];

export type PtcFile = {
  name: string;
  type: PtcType;
  data: Uint8Array;
};

export class PtcError extends Error {}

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

// The data size a type must have, or undefined when the size varies (PRG).
export function fixedSizeFor(type: PtcType) {
  return FIXED_SIZES[type];
}

export const PTC_MAGIC = "PX01";
export const PTC_NAME_OFFSET = 12;
export const PTC_NAME_LENGTH = 8;
export const PTC_MD5_OFFSET = 20;
export const PTC_MD5_LENGTH = 16;
// Everything from here to the end of the file is covered by the MD5 and the size field.
export const PTC_BODY_OFFSET = PTC_MD5_OFFSET + PTC_MD5_LENGTH;
// Within the body, the last four characters of the type string ("RPRG" for PRG).
export const PTC_TYPE_TAG_OFFSET = 8;
export const PTC_TYPE_TAG_LENGTH = 4;

const MAGIC_LENGTH = PTC_MAGIC.length;
const SIZE_OFFSET = 4;
const TYPE_CODE_OFFSET = 8;
const TYPE_STRING_LENGTH = 12;
const HEADER_SIZE = PTC_BODY_OFFSET + TYPE_STRING_LENGTH;
const DEFAULT_PTC_NAME = "PROGRAM";

// Offsets inside a PRG file's data section (the bytes after the heading).
export const PRG_COUNT_OFFSET = 8;
export const PRG_TEXT_OFFSET = 12;
export const PRG_MAX_CHARS = 524228;
// PTC Utilities pads program data with zero bytes to a multiple of this many bytes.
export const PRG_ALIGNMENT = 4;
const PRG_LINE_BREAK = 0x0d;

// The program data length PTC Utilities writes for a program with this many bytes of text.
export function alignedProgramLength(textLength: number) {
  const length = PRG_TEXT_OFFSET + textLength;
  return Math.ceil(length / PRG_ALIGNMENT) * PRG_ALIGNMENT;
}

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
  if (readAscii(bytes, 0, MAGIC_LENGTH) !== PTC_MAGIC) throw new PtcError("Not a PTC file (missing PX01 header).");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(SIZE_OFFSET, true) !== bytes.length - PTC_BODY_OFFSET) {
    throw new PtcError("File size doesn't match its header.");
  }

  const type = PTC_TYPES.find((t) => TYPE_CODES[t] === view.getUint32(TYPE_CODE_OFFSET, true));
  if (!type) throw new PtcError("Unknown file type.");

  const typeString = readAscii(bytes, PTC_BODY_OFFSET, TYPE_STRING_LENGTH);
  if (!typeString.startsWith("PETC") || !typeString.endsWith(type)) {
    throw new PtcError("Type string doesn't match the file type.");
  }

  let data: Uint8Array = bytes.slice(HEADER_SIZE);
  checkDataSize(type, data.length);
  if (type === "MEM") data = encodeMem(decodeMem(data));
  if (type === "PRG") checkProgramLength(data);

  const stored = toHex(bytes.subarray(PTC_MD5_OFFSET, PTC_BODY_OFFSET));
  if (stored !== toHex(ptcChecksum(bytes.subarray(PTC_BODY_OFFSET)))) {
    throw new PtcError("Checksum doesn't match. The file may be corrupted.");
  }

  return { name: readAscii(bytes, PTC_NAME_OFFSET, PTC_NAME_LENGTH).replace(/\0.*$/, ""), type, data };
}

// Program files without the PX01 heading start with the type string and have the same data section.
export function parseProgramFile(bytes: Uint8Array): PtcFile {
  if (readAscii(bytes, 0, TYPE_STRING_LENGTH) !== TYPE_STRINGS.PRG) {
    throw new PtcError("Not a PRG file.");
  }
  const data = bytes.slice(TYPE_STRING_LENGTH);
  checkProgramLength(data);

  return { name: "", type: "PRG", data };
}

// Accepts either a wrapped PTC file or a bare PRG file.
export function parseProjectFile(bytes: Uint8Array): PtcFile {
  if (readAscii(bytes, 0, MAGIC_LENGTH) === PTC_MAGIC) return parsePtc(bytes);
  if (readAscii(bytes, 0, TYPE_STRING_LENGTH) === TYPE_STRINGS.PRG) return parseProgramFile(bytes);
  throw new PtcError("Not a PTC or PRG file.");
}

export function buildPtc(file: PtcFile): Uint8Array {
  if (!/^[\x21-\x7e]{1,8}$/.test(file.name)) {
    throw new PtcError("Names must be 1 to 8 printable ASCII characters.");
  }
  checkDataSize(file.type, file.data.length);

  const bytes = new Uint8Array(HEADER_SIZE + file.data.length);
  const view = new DataView(bytes.buffer);
  writeAscii(bytes, 0, PTC_MAGIC);
  view.setUint32(SIZE_OFFSET, bytes.length - PTC_BODY_OFFSET, true);
  view.setUint32(TYPE_CODE_OFFSET, TYPE_CODES[file.type], true);
  writeAscii(bytes, PTC_NAME_OFFSET, file.name);
  writeAscii(bytes, PTC_BODY_OFFSET, TYPE_STRINGS[file.type]);
  bytes.set(file.data, HEADER_SIZE);
  bytes.set(ptcChecksum(bytes.subarray(PTC_BODY_OFFSET)), PTC_MD5_OFFSET);

  return bytes;
}

// File names are stored uppercase, so only uppercase letters, digits and underscores are accepted.
const FILE_NAME_PATTERN = new RegExp(`^[A-Z0-9_]{1,${PTC_NAME_LENGTH}}$`);

export function normalizeFileName(input: string) {
  return input.trim().toUpperCase();
}

// A copy's name: the source name without trailing digits, plus the lowest number that isn't taken.
export function duplicateFileName(source: string, taken: string[]) {
  const base = source.replace(/\d+$/, "") || source;
  for (let number = 1; ; number++) {
    const suffix = String(number);
    const candidate = `${base.slice(0, PTC_NAME_LENGTH - suffix.length)}${suffix}`;
    if (!taken.includes(candidate)) return candidate;
  }
}

export function validateFileName(name: string) {
  if (!FILE_NAME_PATTERN.test(name)) {
    throw new PtcError(`File names use 1 to ${PTC_NAME_LENGTH} letters, digits or underscores.`);
  }
  return name;
}

// A new file's data section: fixed-size types are zero-filled. A new program holds one line break, as PTC Utilities makes it.
export function blankFileData(type: PtcType): Uint8Array {
  if (type !== "PRG") return new Uint8Array(FIXED_SIZES[type] ?? 0);
  const data = new Uint8Array(alignedProgramLength(1));
  new DataView(data.buffer).setUint32(PRG_COUNT_OFFSET, 1, true);
  data[PRG_TEXT_OFFSET] = PRG_LINE_BREAK;
  return data;
}

export function ptcChecksum(body: Uint8Array) {
  return fromHex(md5Of(body));
}

// Every file download is a PTC file. Bare program files get a heading so they can be
// opened in tools that expect PTC files.
export function toPtcBytes(bytes: Uint8Array, file: PtcFile, fileName: string): Uint8Array {
  if (readAscii(bytes, 0, MAGIC_LENGTH) === PTC_MAGIC && file.type !== "MEM") return bytes;
  if (file.type === "MEM") return buildPtc({ name: file.name, type: file.type, data: file.data });

  return buildPtc({ name: ptcNameFor(fileName), type: file.type, data: file.data });
}

export function ptcFileNameFor(fileName: string) {
  return `${baseName(fileName)}.PTC`;
}

function ptcNameFor(fileName: string) {
  const name = baseName(fileName)
    .replace(/[^\x21-\x7e]/g, "")
    .toUpperCase()
    .slice(0, PTC_NAME_LENGTH);
  return name || DEFAULT_PTC_NAME;
}

export function baseName(fileName: string) {
  return fileName.replace(/\.[^.]*$/, "");
}

function checkDataSize(type: PtcType, length: number) {
  const expectedSize = FIXED_SIZES[type];
  if (expectedSize !== undefined && length !== expectedSize) {
    throw new PtcError(`${type} files must be ${expectedSize} bytes, got ${length}.`);
  }
}

function checkProgramLength(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < PRG_TEXT_OFFSET) throw new PtcError("Program file is too short.");
  const chars = view.getUint32(PRG_COUNT_OFFSET, true);
  if (chars > PRG_MAX_CHARS) {
    throw new PtcError(`Programs can have at most ${PRG_MAX_CHARS} characters, this one has ${chars}.`);
  }
  if (PRG_TEXT_OFFSET + chars > data.length) {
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
