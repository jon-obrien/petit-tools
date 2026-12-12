import { GUIDE_SOURCE } from "@/lib/reference/guide";

export type Acknowledgement = {
  name: string;
  licence?: string;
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
  {
    name: "Klondike (Solitaire)",
    licence: "Community project",
    note: "Rebuilt from a QR code. Credits are shown on the project's card.",
  },
  {
    name: "Pokemon on Petit Computer",
    licence: "Community project",
    note: "Rebuilt from a QR code. Credits are shown on the project's card.",
  },
];

// Reference material the site is built from.
export const REFERENCE_SOURCES: Acknowledgement[] = [
  {
    name: GUIDE_SOURCE.name,
    licence: `By ${GUIDE_SOURCE.author}`,
    note: "Descriptions and examples in the function guide. Example programs are bundled with their QR codes.",
    url: GUIDE_SOURCE.url,
  },
  {
    name: "Petit Computer Help",
    licence: "By SmileBoom Co., Ltd.",
    note: "The Petit Computer manual from 2012. All rights reserved.",
    url: "https://ia601907.us.archive.org/6/items/petitcomputermanual/PetitComputerManual.pdf",
  },
  {
    name: "PTC Utilities",
    licence: "By micono",
    note: "The whole program was referenced when building the tools on this site.",
    url: "http://micutil.com/ptcutilities/top_e.html",
  },
  {
    name: "PTC File Formats",
    url: "https://petitcomputer.fandom.com/wiki/PTC_File_Formats",
    note: "The .PTC file layout (header, checksums and type codes) follows this page.",
  },
  {
    name: "PTC QRs",
    licence: "By ajc2",
    note: "The QR set format (frame headers, data stream and checksums) used by the QR tools follows this document.",
    url: "https://gist.github.com/ajc2/25258be3296847bc55cec9e27d13f053",
  },
  {
    name: "PTCTools",
    licence: "By Minxrod",
    note: "A terminal tool for PTC and QR conversion. The QR sets this site makes were checked against its output.",
    url: "https://github.com/Minxrod/PTCTools",
  },
];

// Dependencies the site is built with, and the licence each one is used under.
export const DEPENDENCIES: Acknowledgement[] = [
  { name: "CodeMirror", licence: "MIT" },
  {
    name: "7-Zip (7z-wasm)",
    licence: "LGPL 2.1 or later",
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
  { name: "Tailwind CSS", licence: "MIT" },
  { name: "shadcn/ui", licence: "MIT", note: "The components in components/ui are copied from shadcn/ui." },
];
