import { extractArchive, isArchiveName } from "@/lib/archive/archive";

const IMAGE_EXTENSION = /\.(png|jpe?g|webp|gif)$/i;
const MACOS_METADATA_FOLDER = "__MACOSX/";

function baseNameOf(path: string) {
  return path.split("/").pop() ?? path;
}

function isImagePath(path: string) {
  const base = baseNameOf(path);

  return !path.includes(MACOS_METADATA_FOLDER) && !base.startsWith("._") && IMAGE_EXTENSION.test(base);
}

// Returns the QR images from the chosen files. Zip and 7z archives are opened, and their images are taken at any folder depth.
export async function readImageFiles(files: File[]): Promise<File[]> {
  const images: File[] = [];
  for (const file of files) {
    if (!isArchiveName(file.name)) {
      images.push(file);
      continue;
    }
    const contents = await extractArchive(file.name, new Uint8Array(await file.arrayBuffer()));
    for (const [path, data] of Object.entries(contents)) {
      if (isImagePath(path)) images.push(new File([new Uint8Array(data)], baseNameOf(path)));
    }
  }

  return images;
}
