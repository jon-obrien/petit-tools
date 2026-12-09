import { canvasToBlob, type ImageFormat } from "@/lib/qr/canvas";
import type { PixelImage } from "@/lib/viewers/images";

export function pixelImageToBlob(image: PixelImage, format: ImageFormat) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d")!;
  context.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0);

  return canvasToBlob(canvas, format);
}
