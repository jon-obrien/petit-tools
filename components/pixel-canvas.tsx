"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

export type PixelRect = { x: number; y: number; width: number; height: number };

export function PixelCanvas({
  width,
  height,
  rgba,
  scale = 1,
  className,
  onPixelClickAction,
  highlight,
}: {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  scale?: number;
  className?: string;
  onPixelClickAction?: (x: number, y: number) => void;
  highlight?: PixelRect;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    context.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  }, [rgba, width, height]);

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    if (!onPixelClickAction) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(width - 1, Math.floor(((event.clientX - rect.left) / rect.width) * width));
    const y = Math.min(height - 1, Math.floor(((event.clientY - rect.top) / rect.height) * height));
    onPixelClickAction(x, y);
  }

  return (
    <div className={cn("relative block max-w-none", className)} style={{ width: width * scale, height: height * scale }}>
      <canvas
        ref={ref}
        width={width}
        height={height}
        onClick={onPixelClickAction ? handleClick : undefined}
        style={{ width: width * scale, height: height * scale, imageRendering: "pixelated" }}
        className={cn("block", onPixelClickAction && "cursor-pointer")}
      />
      {highlight && (
        <div
          aria-hidden
          className="pointer-events-none absolute border-2 border-foreground"
          style={{
            left: highlight.x * scale,
            top: highlight.y * scale,
            width: highlight.width * scale,
            height: highlight.height * scale,
          }}
        />
      )}
    </div>
  );
}
