import type { RgbaImage } from "@/lib/qr/image";

// Finder patterns are three nested squares, dark-light-dark-light-dark in a 1:1:3:1:1 ratio.
const FINDER_RATIO = [1, 1, 3, 1, 1];
const FINDER_MODULES = 7;
const FINDER_HALF_MODULES = 3.5;
const QUIET_MODULES = 4;
const DARK = 1;
const DARK_THRESHOLD = 128;
// Blurred or small codes only give clear markers after scaling up.
const FINDER_SCALE = 2;
const RGBA_CHANNELS = 4;
const WHITE = 255;
const COLUMN_SEARCH_MODULES = 4;
const DUPLICATE_MODULES = 1.5;
const ALIGN_MODULES = 1;
const CORNER_ALIGN_MODULES = 2;
const SIZE_TOLERANCE = 0.3;
const MIN_CODE_MODULES = 21;
const MAX_CODE_MODULES = 177;
const MODULE_TOLERANCE = 2;
const BOX_MODULE_OVERHEAD = FINDER_HALF_MODULES + QUIET_MODULES;
const TIMING_MODULE = 6;
const TIMING_START_MODULE = 8;
const TIMING_CHECK_MODULES = 8;
const TIMING_MATCH = 0.8;
const TIMING_PATCH = 0.5;
const MIN_TIMING_UNIT = 2;

type Run = { dark: boolean; start: number; length: number };
type Finder = { x: number; y: number; unit: number };

export type CodeBox = {
  left: number;
  top: number;
  size: number;
  unit: number;
};

// Returns one box per possible code, each around a triple of finder patterns that fits the QR layout.
export function findCodeBoxes(image: RgbaImage): CodeBox[] {
  const finders = findFinders(image);
  const boxes: CodeBox[] = [];

  for (const a of finders) {
    for (const b of finders) {
      const dx = b.x - a.x;
      if (Math.abs(b.y - a.y) > ALIGN_MODULES * a.unit || dx < (MIN_CODE_MODULES - FINDER_MODULES) * a.unit) {
        continue;
      }
      if (Math.abs(b.unit - a.unit) > SIZE_TOLERANCE * a.unit) continue;

      for (const c of finders) {
        const dy = c.y - a.y;
        if (dy <= 0 || Math.abs(c.x - a.x) > ALIGN_MODULES * a.unit) continue;
        if (Math.abs(dy - dx) > CORNER_ALIGN_MODULES * a.unit) continue;
        if (Math.abs(c.unit - a.unit) > SIZE_TOLERANCE * a.unit) continue;

        // Module sizes are rarely whole pixels, so average the three finders for a steadier estimate.
        const unit = (a.unit + b.unit + c.unit) / 3;
        if (!isQrSize(Math.max(dx, dy) / unit + FINDER_MODULES)) continue;
        const modulesAcross = Math.round(dx / unit) + FINDER_MODULES;
        const modulesDown = Math.round(dy / unit) + FINDER_MODULES;
        if (unit >= MIN_TIMING_UNIT) {
          if (!timingMatches(image, a, true, modulesAcross, unit)) continue;
          if (!timingMatches(image, a, false, modulesDown, unit)) continue;
        }

        const margin = BOX_MODULE_OVERHEAD * unit;
        boxes.push({
          left: Math.round(a.x - margin),
          top: Math.round(a.y - margin),
          size: Math.round(Math.max(dx, dy) + 2 * margin),
          unit,
        });
      }
    }
  }

  return uniqueBoxes(boxes);
}

// Every QR code has a timing pattern: alternating modules between the finders, dark on even positions.
// Checking it is much cheaper than decoding, so false finder triples are dropped before any cropping.
function timingMatches(image: RgbaImage, from: Finder, horizontal: boolean, modules: number, unit: number) {
  const across = (TIMING_MODULE + 0.5 - FINDER_HALF_MODULES) * unit;
  let matched = 0;
  let checked = 0;
  const end = Math.min(modules - TIMING_START_MODULE, TIMING_START_MODULE + TIMING_CHECK_MODULES);
  for (let i = TIMING_START_MODULE; i < end; i++) {
    const along = (i + 0.5 - FINDER_HALF_MODULES) * unit;
    const x = horizontal ? from.x + along : from.x + across;
    const y = horizontal ? from.y + across : from.y + along;
    const dark = averageLuminance(image, x, y, unit * TIMING_PATCH) < DARK_THRESHOLD;
    checked++;
    if (dark === (i % 2 === 0)) matched++;
  }

  return checked > 0 && matched >= checked * TIMING_MATCH;
}

// Mean luminance over a small square around a module centre, so a module's own pixels decide its colour.
function averageLuminance(image: RgbaImage, x: number, y: number, size: number) {
  const steps = [-1, 0, 1];
  let total = 0;
  for (const dy of steps) {
    for (const dx of steps) {
      total += luminance(image, Math.floor(x + (dx * size) / 2), Math.floor(y + (dy * size) / 2));
    }
  }

  return total / (steps.length * steps.length);
}

// A QR code is 21 to 177 modules wide. Module sizes from the image are approximate, so only the range is checked.
function isQrSize(modules: number) {
  return modules >= MIN_CODE_MODULES - MODULE_TOLERANCE && modules <= MAX_CODE_MODULES + MODULE_TOLERANCE;
}

// Triples of finders that belong to one code give almost the same box, so keep one of each.
function uniqueBoxes(boxes: CodeBox[]): CodeBox[] {
  const kept: CodeBox[] = [];
  for (const box of boxes) {
    const duplicate = kept.some(
      (other) =>
        Math.abs(other.left - box.left) <= box.unit &&
        Math.abs(other.top - box.top) <= box.unit &&
        Math.abs(other.size - box.size) <= 2 * box.unit,
    );
    if (!duplicate) kept.push(box);
  }

  return kept;
}

// Copies a box out of the image as greyscale, scaled up with bilinear sampling. Outside the image is white.
export function cropScaled(image: RgbaImage, box: CodeBox, scale: number): RgbaImage {
  const size = Math.round(box.size * scale);
  const data = new Uint8ClampedArray(size * size * RGBA_CHANNELS);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = box.left + (x + 0.5) / scale - 0.5;
      const sy = box.top + (y + 0.5) / scale - 0.5;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const top = luminance(image, x0, y0) * (1 - fx) + luminance(image, x0 + 1, y0) * fx;
      const bottom = luminance(image, x0, y0 + 1) * (1 - fx) + luminance(image, x0 + 1, y0 + 1) * fx;
      const grey = top * (1 - fy) + bottom * fy;
      const i = (y * size + x) * RGBA_CHANNELS;
      data[i] = data[i + 1] = data[i + 2] = grey;
      data[i + 3] = 255;
    }
  }

  return { data, width: size, height: size };
}

export function containsPoint(box: CodeBox, x: number, y: number) {
  return x >= box.left && x < box.left + box.size && y >= box.top && y < box.top + box.size;
}

function findFinders(image: RgbaImage): Finder[] {
  const width = image.width * FINDER_SCALE;
  const height = image.height * FINDER_SCALE;
  const dark = binarize(image, FINDER_SCALE);
  const candidates: Finder[] = [];

  for (let y = 0; y < height; y++) {
    const row = runsOf(dark.subarray(y * width, (y + 1) * width), 0);
    for (let i = 0; i + FINDER_RATIO.length <= row.length; i++) {
      const unit = finderModule(row.slice(i, i + FINDER_RATIO.length));
      if (unit === 0 || !row[i].dark) continue;

      const x = row[i + 2].start + row[i + 2].length / 2;
      const found = verticalCenter(dark, width, height, Math.round(x), y, unit);
      if (found !== null) candidates.push({ x: x / FINDER_SCALE, y: found / FINDER_SCALE, unit: unit / FINDER_SCALE });
    }
  }

  return mergeFinders(candidates);
}

// Looks along a column for the same 1:1:3:1:1 pattern, with the row's y in its centre run.
function verticalCenter(
  dark: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
  unit: number,
): number | null {
  const reach = Math.ceil(COLUMN_SEARCH_MODULES * unit);
  const from = Math.max(0, y - reach);
  const to = Math.min(height, y + reach);
  const column = new Uint8Array(to - from);
  for (let i = from; i < to; i++) column[i - from] = dark[i * width + x];

  const runs = runsOf(column, from);
  for (let i = 0; i + FINDER_RATIO.length <= runs.length; i++) {
    const middle = runs[i + 2];
    if (y < middle.start || y >= middle.start + middle.length) continue;
    const vertical = finderModule(runs.slice(i, i + FINDER_RATIO.length));
    if (vertical === 0 || Math.abs(vertical - unit) > unit / 2) continue;

    return middle.start + middle.length / 2;
  }

  return null;
}

// Returns the unit size if the runs match the finder ratio, or 0 if they don't.
function finderModule(runs: Run[]): number {
  if (runs.length !== FINDER_RATIO.length || !runs[0].dark) return 0;
  const total = runs.reduce((sum, run) => sum + run.length, 0);
  const unit = total / FINDER_MODULES;
  if (unit < 1) return 0;

  for (let k = 0; k < FINDER_RATIO.length; k++) {
    if (Math.abs(runs[k].length - FINDER_RATIO[k] * unit) > unit / 2) return 0;
  }

  return unit;
}

function mergeFinders(candidates: Finder[]): Finder[] {
  const merged: Finder[] = [];
  for (const candidate of candidates) {
    const existing = merged.find(
      (other) =>
        Math.abs(other.x - candidate.x) <= DUPLICATE_MODULES * other.unit &&
        Math.abs(other.y - candidate.y) <= DUPLICATE_MODULES * other.unit,
    );
    if (!existing) merged.push(candidate);
  }

  return merged;
}

function binarize(image: RgbaImage, scale: number): Uint8Array {
  const width = image.width * scale;
  const height = image.height * scale;
  const dark = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = (x + 0.5) / scale - 0.5;
      const sy = (y + 0.5) / scale - 0.5;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const top = luminance(image, x0, y0) * (1 - fx) + luminance(image, x0 + 1, y0) * fx;
      const bottom = luminance(image, x0, y0 + 1) * (1 - fx) + luminance(image, x0 + 1, y0 + 1) * fx;
      dark[y * width + x] = top * (1 - fy) + bottom * fy < DARK_THRESHOLD ? DARK : 0;
    }
  }

  return dark;
}

function luminance(image: RgbaImage, x: number, y: number) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return WHITE;
  const i = (y * image.width + x) * RGBA_CHANNELS;
  return (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3;
}

// Splits a line of 0/1 values into runs. Starts are offset by `base`, so columns report image y values.
function runsOf(values: ArrayLike<number>, base: number): Run[] {
  const runs: Run[] = [];
  let start = 0;
  for (let i = 1; i <= values.length; i++) {
    if (i === values.length || values[i] !== values[start]) {
      runs.push({ dark: values[start] === DARK, start: base + start, length: i - start });
      start = i;
    }
  }

  return runs;
}
