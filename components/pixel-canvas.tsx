"use client";

import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

export type PixelRect = { x: number; y: number; width: number; height: number };

// How far the crosshair lines stop short of the highlighted pixel, in screen pixels.
const CROSSHAIR_GAP_PX = 4;

export function PixelCanvas({
  width,
  height,
  rgba,
  scale = 1,
  className,
  onPixelClickAction,
  onPixelPressAction,
  onPixelDragAction,
  onPixelReleaseAction,
  highlight,
  crosshair = false,
}: {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  scale?: number;
  className?: string;
  onPixelClickAction?: (x: number, y: number) => void;
  onPixelPressAction?: (x: number, y: number) => void;
  onPixelDragAction?: (x: number, y: number) => void;
  onPixelReleaseAction?: () => void;
  highlight?: PixelRect;
  // Draws lines through the highlighted pixel's row and column, so a single pixel is easy to find.
  crosshair?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    context.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  }, [rgba, width, height]);

  function pixelAt(event: MouseEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(width - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * height)));
    return { x, y };
  }

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    if (!onPixelClickAction) return;
    const { x, y } = pixelAt(event);
    onPixelClickAction(x, y);
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!onPixelPressAction) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = pixelAt(event);
    onPixelPressAction(x, y);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!onPixelDragAction || event.buttons === 0) return;
    const { x, y } = pixelAt(event);
    onPixelDragAction(x, y);
  }

  return (
    <div
      className={cn("relative block max-w-none", className)}
      style={{ width: width * scale, height: height * scale }}
    >
      <canvas
        ref={ref}
        width={width}
        height={height}
        onClick={onPixelClickAction ? handleClick : undefined}
        onPointerDown={onPixelPressAction ? handlePointerDown : undefined}
        onPointerMove={onPixelDragAction ? handlePointerMove : undefined}
        onPointerUp={onPixelReleaseAction}
        onPointerCancel={onPixelReleaseAction}
        style={{ width: width * scale, height: height * scale, imageRendering: "pixelated" }}
        className={cn("block", onPixelClickAction && "cursor-pointer", onPixelPressAction && "cursor-crosshair")}
      />
      {highlight && crosshair && <Crosshair highlight={highlight} scale={scale} width={width} height={height} />}
      {highlight && (
        <div
          aria-hidden
          className="pointer-events-none absolute border border-white shadow-[0_0_0_1px_black]"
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

// Four lines that lead to the highlighted pixel and stop short of it, so the pixel itself stays clear.
function Crosshair({
  highlight,
  scale,
  width,
  height,
}: {
  highlight: PixelRect;
  scale: number;
  width: number;
  height: number;
}) {
  const left = highlight.x * scale;
  const top = highlight.y * scale;
  const right = (highlight.x + highlight.width) * scale;
  const bottom = (highlight.y + highlight.height) * scale;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const line = "pointer-events-none absolute bg-white shadow-[0_0_0_1px_black]";
  return (
    <>
      <div
        aria-hidden
        className={cn(line, "w-px")}
        style={{ left: centerX, top: 0, height: Math.max(0, top - CROSSHAIR_GAP_PX) }}
      />
      <div
        aria-hidden
        className={cn(line, "w-px")}
        style={{
          left: centerX,
          top: bottom + CROSSHAIR_GAP_PX,
          height: Math.max(0, height * scale - bottom - CROSSHAIR_GAP_PX),
        }}
      />
      <div
        aria-hidden
        className={cn(line, "h-px")}
        style={{ top: centerY, left: 0, width: Math.max(0, left - CROSSHAIR_GAP_PX) }}
      />
      <div
        aria-hidden
        className={cn(line, "h-px")}
        style={{
          top: centerY,
          left: right + CROSSHAIR_GAP_PX,
          width: Math.max(0, width * scale - right - CROSSHAIR_GAP_PX),
        }}
      />
    </>
  );
}
