"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { openSearchPanel } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { glyphPathsFacet, prgEditorExtensions } from "@/components/editor/prg-codemirror";
import { prgDocFromData } from "@/lib/editor/prg-text";
import { PRG_MAX_CHARS, type PtcFile } from "@/lib/ptc/file";
import { glyphPathsFor } from "@/lib/viewers/glyphs";
import { PrgMinimap } from "@/components/editor/prg-minimap";

// Shows a PRG file read-only in CodeMirror, so it shares the editor's glyphs, colours and search.
export function PrgViewer({ file, font }: { file: PtcFile; font: PtcFile | null }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const glyphPaths = useMemo(() => (font ? glyphPathsFor(font) : null), [font]);
  const [view, setView] = useState<EditorView | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: prgDocFromData(file.data),
        extensions: [
          glyphPathsFacet.of(glyphPaths),
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
          prgEditorExtensions(PRG_MAX_CHARS),
        ],
      }),
    });
    viewRef.current = view;
    setView(view);

    return () => {
      viewRef.current = null;
      view.destroy();
      setView(null);
    };
  }, [file, glyphPaths]);

  // A read-only editor can't take focus, so its own keymap never sees Ctrl+F. The host takes focus
  // instead, and this opens CodeMirror's search before the browser's find.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const view = viewRef.current;
    if (!view || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "f") return;
    event.preventDefault();
    openSearchPanel(view);
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden border font-mono text-sm">
      <div
        ref={hostRef}
        tabIndex={0}
        onMouseDownCapture={() => hostRef.current?.focus()}
        onKeyDown={onKeyDown}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none"
      />
      <PrgMinimap view={view} version={0} />
    </div>
  );
}
