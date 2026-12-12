import { assetUrl } from "@/lib/base-path";
import guide from "@/lib/reference/guide-entries.json";

export type GuideBlock = { kind: "text" | "code"; text: string };

export type GuideEntry = {
  id: string;
  ids: string[];
  title: string;
  description: GuideBlock[];
  example: GuideBlock[];
  output: GuideBlock[];
  qr: string | null;
};

export type GuideSource = { name: string; author: string; url: string };

export const GUIDE_SOURCE: GuideSource = guide.source;
export const GUIDE_ENTRIES: GuideEntry[] = guide.entries as GuideEntry[];

export const LETTERS = Array.from({ length: 26 }, (_, index) => String.fromCharCode("A".charCodeAt(0) + index));

const REFERENCE_ASSETS = assetUrl("/assets/reference");

// The QR image and the example file share a name, taken from the guide's link (qr/abs.png gives abs).
function exampleName(entry: GuideEntry) {
  if (!entry.qr) return null;
  return entry.qr.replace(/^qr\//, "").replace(/\.png$/, "");
}

export function qrImageUrl(entry: GuideEntry) {
  const name = exampleName(entry);
  return name ? `${REFERENCE_ASSETS}/qr/${name}.png` : null;
}

export function exampleFileUrl(entry: GuideEntry) {
  const name = exampleName(entry);
  return name ? `${REFERENCE_ASSETS}/examples/${name}.PTC` : null;
}

export function letterOf(entry: GuideEntry) {
  return entry.ids[0].charAt(0).toUpperCase();
}

export function matchesQuery(entry: GuideEntry, query: string) {
  const search = query.trim().toUpperCase();
  if (!search) return true;
  const searchLower = search.toLowerCase();
  return (
    entry.ids.some((id) => id.includes(search)) ||
    entry.title.toUpperCase().includes(search) ||
    entry.description.some((block) => block.text.toLowerCase().includes(searchLower))
  );
}
