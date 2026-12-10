import { GUIDE_SOURCE } from "@/lib/reference/guide";

export type Acknowledgement = {
  name: string;
  licence: string;
  note?: string;
  url?: string;
};

// Files that come from other people's work, with the credit or licence they need.
export const BUNDLED_FILES: Acknowledgement[] = [
  {
    name: "SmileBoom",
    licence: "Sample programs, fonts, palettes and similar",
    note: "Bundled as-is. Belongs to SmileBoom Co., Ltd.",
  },
  {
    name: "SMMV6",
    licence: "Community project",
    note: "Credits are shown on the project's card.",
  },
  {
    name: "Flappy Bird",
    licence: "Community project",
    note: "Rebuilt from a QR code. Credits are shown on the project's card.",
  },
];

// Reference material the function guide is built from.
export const REFERENCE_SOURCES: Acknowledgement[] = [
  {
    name: GUIDE_SOURCE.name,
    licence: `By ${GUIDE_SOURCE.author}, used with credit`,
    note: "Descriptions and examples in the function guide. Example programs are bundled with their QR codes.",
    url: GUIDE_SOURCE.url,
  },
];

// Libraries the site is built with, and the licence each one is used under.
export const LIBRARIES: Acknowledgement[] = [
  {
    name: "7-Zip (7z-wasm)",
    licence: "LGPL 2.1 or later, with unRAR restriction",
    note: "Licence text is in /assets/7z/License.txt.",
  },
  { name: "fflate", licence: "MIT" },
  { name: "qrcode", licence: "MIT" },
  { name: "jsQR", licence: "Apache 2.0" },
  { name: "js-md5", licence: "MIT" },
  { name: "idb", licence: "ISC" },
  { name: "Lucide icons", licence: "ISC" },
  { name: "Next.js", licence: "MIT" },
  { name: "React", licence: "MIT" },
  { name: "Base UI", licence: "MIT" },
  { name: "next-themes", licence: "MIT" },
  { name: "class-variance-authority", licence: "Apache 2.0" },
  { name: "clsx", licence: "MIT" },
  { name: "tailwind-merge", licence: "MIT" },
  { name: "tw-animate-css", licence: "MIT" },
];
