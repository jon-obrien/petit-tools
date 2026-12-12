# Petit Tools

A browser-based toolkit for Petit Computer (Nintendo DSi) files. It runs entirely client-side as a static website: no install, no server, and no uploads. Projects are stored in your browser and can be exported.

[Live site](https://jon-obrien.github.io/petit-tools/) · [Source on GitHub](https://github.com/jon-obrien/petit-tools)

## Features

- **Projects:** create, rename, copy, export and delete your own projects. Sample, community and system projects are read-only, but they can be exported and copied into your projects.
- **File viewers and editors:** PRG (program text), MEM (memory text), COL (palettes), GRP (graphics), CHR (tile sheets) and SCR (tile maps). Editors open only for your projects. Changes save automatically.
- **QR tools:** make QR code sets from `.PTC` files, and read QR code sets from images back into files. Output can be merged into one image, split into single images, or archived as zip or 7z.
- **Import and export:** `.PTC` files, `.PRG` files (wrapped as `.PTC` on import and export), QR images, and project archives.
- **Function guide:** a reference for the Petit Computer functions, with descriptions and examples.
- **Bundled projects:** sample programs, the SmileBoom system files, and a few community projects.

## Screenshots

![Home page](docs/screenshots/home.png)

![Program editor](docs/screenshots/prg-editor.png)

![Graphics editor](docs/screenshots/grp-editor.png)

![QR tools](docs/screenshots/qr-tools.png)

## Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

To reproduce the GitHub Pages subpath locally, run `NEXT_PUBLIC_BASE_PATH=/petit-tools pnpm dev` and open `http://localhost:3000/petit-tools`.

## Build

```bash
pnpm build
```

This produces a static site in `out/` that can be hosted on any static file server.

When the site is served under a subpath, set `NEXT_PUBLIC_BASE_PATH` for the build. Next prefixes the pages and `_next` assets, and `lib/base-path.ts` prefixes the bundled files in `public/`:

```bash
NEXT_PUBLIC_BASE_PATH=/petit-tools pnpm build
```

## Deployment

The site is hosted on GitHub Pages as a project site at `https://<user>.github.io/petit-tools/`. The workflow in `.github/workflows/deploy.yml` builds and publishes it on every push to `main`.

- Pushing to `main` runs the workflow. It enables Pages on the first run; if that is blocked, enable it under **Settings → Pages → Source: GitHub Actions**.
- The base path is set in the workflow (`NEXT_PUBLIC_BASE_PATH: /petit-tools`). If the repository is renamed, update it to match.
- IndexedDB is per origin, so projects created on `localhost:3000` do not appear on the deployed site. Export them first, then import them there.

## Project layout

- `app/`: the pages (home, project, QR tools).
- `components/`: shared components. `components/ui/` holds the shadcn/ui components.
- `components/editor/`, `components/viewers/`: the file editors and viewers.
- `lib/ptc/`: the `.PTC` file format: parsing, checksums, and rebuilding files.
- `lib/viewers/`: decoding for each file type (colours, tiles, maps, text).
- `lib/qr/`: QR code encoding and decoding. Decoding runs in a web worker.
- `lib/storage/`: the IndexedDB store for your projects and files.
- `lib/samples-manifest.json`: the list of bundled projects and their files and credits.
- `public/assets/`: the bundled files. `system/` holds the system assets, `smileboom/` the sample programs, and `community/` the community projects.

## Storage

Your projects and files are stored in IndexedDB in your browser (database `petit-tools`). Clearing site data removes them, so export anything you want to keep.

## Disclaimer

Petit Computer and all of its bundled assets (sample programs, fonts, palettes, sounds, and similar) belong to SmileBoom Co., Ltd. This project is not affiliated with or endorsed by SmileBoom.

## Credits

The same credits are shown in Settings, under Credits.

### Petit Computer files

- **SmileBoom:** sample programs, fonts, palettes and similar. Bundled as-is. Belongs to SmileBoom Co., Ltd.
- **SMMV6**, **Flappy Bird**, **Klondike (Solitaire)** and **Pokemon on Petit Computer:** community projects. Credits are shown on each project's card. Flappy Bird, Klondike and Pokemon were rebuilt from QR codes.

### Reference

- **Petit Computer Function Guide** by Snailface: descriptions and examples in the function guide. http://12me21.github.io/PetitComputerFunctionGuide/
- **Petit Computer Help** by SmileBoom Co., Ltd. (2012, all rights reserved): the Petit Computer manual. https://ia601907.us.archive.org/6/items/petitcomputermanual/PetitComputerManual.pdf
- **PTC Utilities** by micono: the whole program was referenced when building the tools. http://micutil.com/ptcutilities/top_e.html
- **PTC File Formats** (Fandom wiki): the `.PTC` file layout follows this page. https://petitcomputer.fandom.com/wiki/PTC_File_Formats
- **PTC QRs and SD File Handling** by ajc2: the QR set format follows this document. https://gist.github.com/ajc2/25258be3296847bc55cec9e27d13f053
- **PTCTools** by Minxrod: a terminal tool for PTC and QR conversion. Its QR output was checked against this site's. https://github.com/Minxrod/PTCTools

### Dependencies

- CodeMirror (MIT)
- 7-Zip via 7z-wasm (LGPL 2.1 or later)
- fflate (MIT), qrcode (MIT), js-md5 (MIT)
- jsQR (Apache 2.0)
- idb (ISC)
- Lucide icons (ISC)
- Next.js (MIT), React (MIT), Base UI (MIT), next-themes (MIT)
- class-variance-authority (Apache 2.0), clsx (MIT), tailwind-merge (MIT), tw-animate-css (MIT)
- Tailwind CSS (MIT)
- shadcn/ui (MIT): the components in `components/ui` are copied from it
