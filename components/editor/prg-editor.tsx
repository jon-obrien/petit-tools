"use client";

import { useEffect, useRef, useState } from "react";
import {
  cursorLineDown,
  cursorLineUp,
  deleteCharForward,
  insertNewline,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from "@codemirror/commands";
import { closeSearchPanel, openSearchPanel, searchPanelOpen } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { Redo2, Undo2 } from "lucide-react";
import { PrgMinimap } from "@/components/editor/prg-minimap";
import {
  deleteOneCharBackward,
  glyphPathsFacet,
  overwriteField,
  prgEditorExtensions,
  setOverwriteEffect,
} from "@/components/editor/prg-codemirror";
import { PtcKeyboard } from "@/components/editor/ptc-keyboard";
import { Button } from "@/components/ui/button";
import { useNotify } from "@/components/notify-provider";
import { registerSaveFlush } from "@/lib/storage/projects";
import {
  PRG_MAX_LINES,
  docCharForCode,
  prgDataFromDoc,
  prgDisplayText,
  prgDocFromData,
  withTrailingLineBreak,
} from "@/lib/editor/prg-text";
import type { PtcKeyboardAction } from "@/lib/editor/ptc-keyboard";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { PRG_MAX_CHARS, type PtcFile } from "@/lib/ptc/file";
import { glyphPathsFor } from "@/lib/viewers/glyphs";
import { useStoredValue } from "@/lib/use-stored-value";

const SAVE_DELAY_MS = 500;
const TAB_SPACES = "    ";
const KEYBOARD_OPEN_KEY = "petit-tools:prg-keyboard-open";

function parseStoredBoolean(raw: string) {
  return raw === "true" ? true : raw === "false" ? false : undefined;
}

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
  const [keyboardOpen, setKeyboardOpen] = useStoredValue(KEYBOARD_OPEN_KEY, false, parseStoredBoolean);
  const [overwrite, setOverwrite] = useState(false);
  const notify = useNotify();
  const [view, setView] = useState<EditorView | null>(null);
  const [docVersion, setDocVersion] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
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
          EditorView.updateListener.of((update) => {
            if (update.transactions.length > 0) setFindOpen(searchPanelOpen(update.state));
          }),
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

  function runCommand(command: (view: EditorView) => boolean) {
    const view = viewRef.current;
    if (!view) return;
    command(view);
    view.focus();
  }

  function insertText(text: string, userEvent = "input") {
    const view = viewRef.current;
    if (!view || text.length === 0) return;
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + text.length },
      userEvent,
      scrollIntoView: true,
    });
    view.focus();
  }

  function insertCodes(codes: number[]) {
    insertText(codes.map(docCharForCode).join(""));
  }

  function toggleOverwrite() {
    const view = viewRef.current;
    if (!view) return;
    const next = !view.state.field(overwriteField, false);
    view.dispatch({ effects: setOverwriteEffect.of(next) });
    view.dom.classList.toggle("cm-overwrite", next);
    setOverwrite(next);
    view.focus();
  }

  function moveCursor(direction: "left" | "right" | "up" | "down") {
    const view = viewRef.current;
    if (!view) return;
    if (direction === "up" || direction === "down") {
      (direction === "up" ? cursorLineUp : cursorLineDown)(view);
    } else {
      const head = view.state.selection.main.head;
      const next = direction === "left" ? Math.max(0, head - 1) : Math.min(view.state.doc.length, head + 1);
      view.dispatch({ selection: { anchor: next }, scrollIntoView: true });
    }
    view.focus();
  }

  function keyboardAction(action: PtcKeyboardAction) {
    switch (action) {
      case "backspace":
        runCommand(deleteOneCharBackward);
        break;
      case "delete":
        runCommand(deleteCharForward);
        break;
      case "enter":
        runCommand(insertNewline);
        break;
      case "tab":
        insertText(TAB_SPACES);
        break;
      case "space":
        insertCodes([0x20]);
        break;
      case "insert":
        toggleOverwrite();
        break;
      case "search": {
        const view = viewRef.current;
        if (view) {
          if (searchPanelOpen(view.state)) closeSearchPanel(view);
          else openSearchPanel(view);
        }
        break;
      }
      case "escape": {
        const view = viewRef.current;
        if (!view) break;
        if (searchPanelOpen(view.state)) closeSearchPanel(view);
        else setKeyboardOpen(false);
        view.focus();
        break;
      }
      default:
        break;
    }
  }

  async function copySelection() {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const text = from === to ? view.state.doc.lineAt(from).text : view.state.sliceDoc(from, to);
    try {
      await navigator.clipboard.writeText(prgDisplayText(text));
      notify("Copied.");
    } catch {
      notify("The clipboard couldn't be written.");
    }
    view.focus();
  }

  async function pasteClipboard() {
    const view = viewRef.current;
    if (!view) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) insertText(text, "input.paste");
    } catch {
      notify("The clipboard couldn't be read. Press Ctrl+V to paste.");
    }
    view.focus();
  }

  function keyboardFunction(text: string) {
    insertText(text);
  }

  function toggleKeyboard() {
    setKeyboardOpen(!keyboardOpen);
    viewRef.current?.focus();
  }

  function closeKeyboard() {
    setKeyboardOpen(false);
    viewRef.current?.focus();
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
            onClick={() => runCommand(undo)}
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={() => runCommand(redo)}
          >
            <Redo2 className="size-4" />
          </Button>
          <Button
            size="xs"
            variant="outline"
            aria-pressed={keyboardOpen}
            onClick={toggleKeyboard}
          >
            Keyboard
          </Button>
        </div>
      </ViewerToolbar>
      <div className="flex min-h-0 flex-1 overflow-hidden border font-mono text-sm">
        <div ref={hostRef} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" />
        <PrgMinimap view={view} version={docVersion} />
      </div>
      {keyboardOpen && (
        <div className="max-h-[46dvh] shrink-0 overflow-y-auto">
          <PtcKeyboard
            overwrite={overwrite}
            findOpen={findOpen}
            glyphPaths={glyphPaths}
            onInsertAction={insertCodes}
            onActionAction={keyboardAction}
            onCopyAction={() => void copySelection()}
            onPasteAction={() => void pasteClipboard()}
            onArrowAction={moveCursor}
            onFunctionAction={keyboardFunction}
            onCloseAction={closeKeyboard}
          />
        </div>
      )}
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
