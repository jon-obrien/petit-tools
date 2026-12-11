import { fixedSizeFor, type PtcFile } from "@/lib/ptc/file";

// The message shown instead of an editor when a file's data isn't the size its type needs.
export function editSizeProblem(file: PtcFile): string | null {
  const size = fixedSizeFor(file.type);
  if (size === undefined || file.data.length === size) return null;
  return `${file.type} files must be ${size} bytes to edit. This one is ${file.data.length} bytes.`;
}
