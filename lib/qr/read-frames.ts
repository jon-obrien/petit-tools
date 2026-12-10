import type { ReadProgress } from "@/lib/qr/decode";
import type { RgbaImage } from "@/lib/qr/image";

type WorkerReply = { progress: ReadProgress } | { frames: Uint8Array[] } | { error: string };

// Runs the QR reader in a worker, so the page stays responsive while a picture is scanned.
export function readQrFramesInWorker(
  image: RgbaImage,
  onProgress?: (progress: ReadProgress) => void,
): Promise<Uint8Array[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./decode-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data;
      if ("progress" in reply) {
        onProgress?.(reply.progress);
        return;
      }
      worker.terminate();
      if ("error" in reply) reject(new Error(reply.error));
      else resolve(reply.frames);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "The QR codes couldn't be read."));
    };
    const data = new Uint8ClampedArray(image.data);
    worker.postMessage({ data, width: image.width, height: image.height }, [data.buffer]);
  });
}
