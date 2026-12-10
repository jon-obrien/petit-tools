import { readQrFrames, type ReadProgress } from "@/lib/qr/decode";
import type { RgbaImage } from "@/lib/qr/image";

// Reads QR frames off the main thread, so the page keeps responding while a large picture is scanned.
type ReadReply = { progress: ReadProgress } | { frames: Uint8Array[] } | { error: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<RgbaImage>) => void) | null;
  postMessage(message: ReadReply, transfer: Transferable[]): void;
};

scope.onmessage = (event) => {
  try {
    const frames = readQrFrames(event.data, (progress) => scope.postMessage({ progress }, []));
    scope.postMessage(
      { frames },
      frames.map((frame) => frame.buffer),
    );
  } catch (err) {
    scope.postMessage({ error: err instanceof Error ? err.message : "The QR codes couldn't be read." }, []);
  }
};
