"use client";

import { useLayoutEffect, useRef, useState } from "react";

// Tracks the rendered width of an element, so a layout can fit the space it really has. The width is
// read before the first paint, so the layout never shows in the wrong arrangement first.
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}
