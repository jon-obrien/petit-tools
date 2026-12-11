"use client";

import { useEffect, useRef, useState } from "react";
import { redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { Redo2, Undo2 } from "lucide-react";
import { GlyphKeyboard } from "@/components/editor/glyph-keyboard";
import { PrgMinimap } from "@/components/editor/prg-minimap";
import { glyphPathsFacet, prgEditorExtensions } from "@/components/editor/prg-codemirror";
import { Button } from "@/components/ui/button";
import { registerSaveFlush } from "@/lib/storage/projects";
import {
  PRG_MAX_LINES,
  docCharForCode,
  prgDataFromDoc,
  prgDocFromData,
  withTrailingLineBreak,
} from "@/lib/editor/prg-text";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { PRG_MAX_CHARS, type PtcFile } from "@/lib/ptc/file";
import { glyphPathsFor } from "@/lib/viewers/glyphs";

const SAVE_DELAY_MS = 500;

type SaveStatus = "saved" | "saving" | "failed";

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Saved. Changes save automatically.",
  saving: "Saving…",
  failed: "This change couldn't be saved.",
};

type Position = { line: number; column: number };
type Counts = { chars: number; lines: number };

export function PrgEditor({
  file,
  font,
  onSaveAction,
}: {
  file: PtcFile;
  font: PtcFile;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  // The editor keeps its own copy from here on. Later saves don't rebuild it, so the cursor and undo history stay.
  const [initialData] = useState(() => file.data);
  const [glyphPaths] = useState(() => glyphPathsFor(font));
  const [counts, setCounts] = useState<Counts>(() => {
    const doc = prgDocFromData(initialData);
    return { chars: doc.length, lines: doc.split("\n").length };
  });
  const [position, setPosition] = useState<Position>({ line: 1, column: 1 });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [view, setView] = useState<EditorView | null>(null);
  const [docVersion, setDocVersion] = useState(0);
  const viewRef = useRef<EditorView | null>(null);
  const onSaveRef = useRef(onSaveAction);

  useEffect(() => {
    onSaveRef.current = onSaveAction;
  }, [onSaveAction]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let data = initialData;
    let savedDoc = prgDocFromData(data);
    let saveChain: Promise<void> = Promise.resolve();
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Saves run one after another, so a slow write can't finish after a newer one.
    const save = (doc: string) => {
      const changed = doc !== savedDoc;
      if (changed) {
        data = prgDataFromDoc(data, withTrailingLineBreak(doc));
        savedDoc = doc;
      }
      const next = data;
      const write = saveChain
        .then(() => (changed ? onSaveRef.current(next) : undefined))
        .then(
          () => {
            if (saveChain === write) setStatus("saved");
          },
          () => setStatus("failed"),
        );
      saveChain = write;
    };

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: savedDoc,
        extensions: [
          glyphPathsFacet.of(glyphPaths),
          prgEditorExtensions(
            PRG_MAX_CHARS,
            () => {
              setCounts({ chars: view.state.doc.length, lines: view.state.doc.lines });
              setDocVersion((version) => version + 1);
              setStatus("saving");
              clearTimeout(timer);
              timer = setTimeout(() => save(view.state.doc.toString()), SAVE_DELAY_MS);
            },
            (state) => {
              const head = state.selection.main.head;
              const line = state.doc.lineAt(head);
              setPosition({ line: line.number, column: head - line.from + 1 });
              setCanUndo(undoDepth(state) > 0);
              setCanRedo(redoDepth(state) > 0);
            },
          ),
        ],
      }),
    });
    viewRef.current = view;
    // The minimap needs the view, which only exists once the effect has created it.
    setView(view);
    const unregister = registerSaveFlush(() => {
      clearTimeout(timer);
      save(view.state.doc.toString());
      return saveChain;
    });

    return () => {
      unregister();
      clearTimeout(timer);
      save(view.state.doc.toString());
      view.destroy();
      viewRef.current = null;
      setView(null);
    };
  }, [initialData, glyphPaths]);

  function runHistory(command: (view: EditorView) => boolean) {
    const view = viewRef.current;
    if (!view) return;
    command(view);
    view.focus();
  }

  function insertCode(code: number) {
    const view = viewRef.current;
    if (!view) return;
    const char = docCharForCode(code);
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: char },
      selection: { anchor: from + char.length },
      userEvent: "input",
    });
    view.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <ViewerToolbar>
        <ViewerStatus>{STATUS_TEXT[status]}</ViewerStatus>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={() => runHistory(undo)}
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={() => runHistory(redo)}
          >
            <Redo2 className="size-4" />
          </Button>
          <Button
            size="xs"
            variant="outline"
            aria-pressed={keyboardOpen}
            onClick={() => setKeyboardOpen((open) => !open)}
          >
            Keyboard
          </Button>
        </div>
      </ViewerToolbar>
      <div className="flex min-h-0 flex-1 overflow-hidden border font-mono text-sm">
        <div ref={hostRef} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" />
        <PrgMinimap view={view} version={docVersion} />
      </div>
      {keyboardOpen && <GlyphKeyboard glyphPaths={glyphPaths} onInsertAction={insertCode} />}
      <div className="flex min-h-7 items-center justify-between gap-2 border-t pt-2 font-mono text-xs text-muted-foreground">
        <span className="tabular-nums">
          Ln {position.line}, Col {position.column}
        </span>
        <span className="tabular-nums">
          {counts.chars} / {PRG_MAX_CHARS} characters · {counts.lines} / {PRG_MAX_LINES} lines
        </span>
      </div>
    </div>
  );
}
