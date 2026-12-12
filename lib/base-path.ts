// The path the site is served under. A GitHub Pages project site builds with NEXT_PUBLIC_BASE_PATH set, for
// example `/petit-tools`; local development leaves it empty and runs at the site root.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Adds the base path to a file in `public/`. Next only prefixes routes and `_next` assets, so static files that
// are referenced by URL need this.
export function assetUrl(path: string) {
  return path.startsWith("/") ? `${BASE_PATH}${path}` : path;
}
