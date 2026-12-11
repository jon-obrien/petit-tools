"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { EditorView } from "@codemirror/view";
import { PRG_MAX_LINE_CHARS } from "@/lib/editor/prg-text";

const MINIMAP_WIDTH_PX = 72;

type Scroll = { top: number; total: number; shown: number };

// Puts the point at `fraction` of the program in the middle of the text view.
function scrollToFraction(view: EditorView, fraction: number) {
  const scroller = view.scrollDOM;
  scroller.scrollTop = fraction * scroller.scrollHeight - scroller.clientHeight / 2;
}

// A wheel event's delta is in pixels, lines or pages, depending on the system settings.
function wheelPixels(event: WheelEvent, lineHeight: number, pageHeight: number) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return event.deltaY * lineHeight;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return event.deltaY * pageHeight;
  return event.deltaY;
}

// A map of the whole program beside the text, as in VS Code. Each line is a thin bar as long as its text,
// and the box marks what's on screen. Clicking or dragging on the map scrolls the text to that place, and
// the wheel scrolls it like the text does. `version` changes whenever the text changes, so the map is drawn
// again.
export function PrgMinimap({ view, version }: { view: EditorView | null; version: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [height, setHeight] = useState(0);
  const [scroll, setScroll] = useState<Scroll | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => setHeight(container.clientHeight));
    observer.observe(container);
    setHeight(container.clientHeight);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!view) return;
    const scroller = view.scrollDOM;
    function read() {
      setScroll({ top: scroller.scrollTop, total: scroller.scrollHeight, shown: scroller.clientHeight });
    }
    read();
    scroller.addEventListener("scroll", read, { passive: true });
    return () => scroller.removeEventListener("scroll", read);
  }, [view, version]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !view) return;
    const editor = view;
    // The map scrolls the text as the wheel does over the text itself.
    function onWheel(event: WheelEvent) {
      if (event.deltaY === 0) return;
      event.preventDefault();
      editor.scrollDOM.scrollTop += wheelPixels(event, editor.defaultLineHeight, editor.scrollDOM.clientHeight);
    }
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !view || height === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = MINIMAP_WIDTH_PX * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = getComputedStyle(canvas).color;

    const doc = view.state.doc;
    const lines = doc.lines;
    const perChar = MINIMAP_WIDTH_PX / PRG_MAX_LINE_CHARS;
    // Each pixel row shows the longest line in its share of the program, so long files still show their shape.
    for (let row = 0; row < height; row++) {
      const first = Math.floor((row * lines) / height);
      const last = Math.min(lines, Math.max(first + 1, Math.floor(((row + 1) * lines) / height)));
      let longest = 0;
      for (let number = first + 1; number <= last; number++) {
        longest = Math.max(longest, doc.line(number).length);
      }
      if (longest > 0) ctx.fillRect(0, row, Math.min(longest, PRG_MAX_LINE_CHARS) * perChar, 1);
    }
  }, [view, version, height]);

  function seek(clientY: number) {
    const container = containerRef.current;
    if (!view || !container) return;
    const fraction = Math.min(1, Math.max(0, (clientY - container.getBoundingClientRect().top) / height));
    scrollToFraction(view, fraction);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    seek(event.clientY);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seek(event.clientY);
  }

  const box =
    scroll && scroll.total > 0 && height > 0
      ? {
          top: (scroll.top / scroll.total) * height,
          height: Math.max((scroll.shown / scroll.total) * height, 1),
        }
      : null;

  return (
    <div
      ref={containerRef}
      aria-hidden
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
      onPointerCancel={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
      style={{ width: MINIMAP_WIDTH_PX }}
      className="relative shrink-0 cursor-pointer touch-none border-l select-none"
    >
      <canvas ref={canvasRef} className="block size-full text-muted-foreground/60" />
      {box && (
        <div className="absolute inset-x-0 border-y bg-foreground/10" style={{ top: box.top, height: box.height }} />
      )}
    </div>
  );
}
