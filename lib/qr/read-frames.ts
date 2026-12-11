import type { ReadProgress } from "@/lib/qr/decode";
import type { RgbaImage } from "@/lib/qr/image";

type WorkerReply = { progress: ReadProgress } | { frames: Uint8Array[] } | { error: string };

export class QrReadCancelledError extends Error {
  constructor() {
    super("QR reading was cancelled.");
    this.name = "QrReadCancelledError";
  }
}

// Runs the QR reader in a worker, so the page stays responsive while a picture is scanned.
// Aborting the signal stops the worker straight away and rejects with QrReadCancelledError.
export function readQrFramesInWorker(
  image: RgbaImage,
  onProgress?: (progress: ReadProgress) => void,
  signal?: AbortSignal,
): Promise<Uint8Array[]> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new QrReadCancelledError());
      return;
    }
    const worker = new Worker(new URL("./decode-worker.ts", import.meta.url), { type: "module" });
    const stop = () => {
      worker.terminate();
      signal?.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      stop();
      reject(new QrReadCancelledError());
    };
    signal?.addEventListener("abort", cancel, { once: true });
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data;
      if ("progress" in reply) {
        onProgress?.(reply.progress);
        return;
      }
      stop();
      if ("error" in reply) reject(new Error(reply.error));
      else resolve(reply.frames);
    };
    worker.onerror = (event) => {
      stop();
      reject(new Error(event.message || "The QR codes couldn't be read."));
    };
    const data = new Uint8ClampedArray(image.data);
    worker.postMessage({ data, width: image.width, height: image.height }, [data.buffer]);
  });
}
