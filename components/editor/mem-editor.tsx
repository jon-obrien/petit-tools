"use client";

import { useEffect, useRef, useState } from "react";
import {
  cursorLineDown,
  cursorLineUp,
  deleteCharForward,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from "@codemirror/commands";
import { closeSearchPanel, openSearchPanel, searchPanelOpen } from "@codemirror/search";
import { EditorState, Prec, Transaction } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { PrgMinimap } from "@/components/editor/prg-minimap";
import {
  deleteOneCharBackward,
  glyphPathsFacet,
  overwriteField,
  prgEditorExtensions,
  setOverwriteEffect,
} from "@/components/editor/prg-codemirror";
import { PtcKeyboard } from "@/components/editor/ptc-keyboard";
import { SAVE_STATUS_TEXT, useAutoSave } from "@/components/editor/use-auto-save";
import { useNotify } from "@/components/notify-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import type { PtcKeyboardAction } from "@/lib/editor/ptc-keyboard";
import { PRG_CHARSET, isPtcCharacter, ptcTextOf } from "@/lib/ptc/charset";
import type { PtcFile } from "@/lib/ptc/file";
import { glyphPathsFor } from "@/lib/viewers/glyphs";
import { MEM_MAX_CHARS, decodeMem, encodeMem } from "@/lib/viewers/mem";
import { useStoredValue } from "@/lib/use-stored-value";

const KEYBOARD_OPEN_KEY = "petit-tools:mem-keyboard-open";
const TAB_SPACES = "    ";
const LINE_BREAK = "\n";

function parseStoredBoolean(raw: string) {
  return raw === "true" ? true : raw === "false" ? false : undefined;
}

// MEM text is one line, so Enter does nothing and line breaks are removed wherever they come from.
const singleLine = EditorState.transactionFilter.of((transaction) => {
  if (!transaction.docChanged) return transaction;
  const changes: { from: number; to: number; insert: string }[] = [];
  let hasBreak = false;
  transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    const text = inserted.toString();
    if (text.includes(LINE_BREAK)) hasBreak = true;
    changes.push({ from: fromA, to: toA, insert: text.split(LINE_BREAK).join("") });
  });
  if (!hasBreak) return transaction;
  return { changes, userEvent: transaction.annotation(Transaction.userEvent) };
});

// Edits a MEM file's text in the same editor as PRG. It saves as you type.
export function MemEditor({
  file,
  font,
  onSaveAction,
}: {
  file: PtcFile;
  font: PtcFile;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [initialData] = useState(() => file.data);
  const [glyphPaths] = useState(() => glyphPathsFor(font));
  const [position, setPosition] = useState({ line: 1, column: 1 });
  const [length, setLength] = useState(() => decodeMem(initialData).length);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useStoredValue(KEYBOARD_OPEN_KEY, false, parseStoredBoolean);
  const [overwrite, setOverwrite] = useState(false);
  const [view, setView] = useState<EditorView | null>(null);
  const [docVersion, setDocVersion] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const viewRef = useRef<EditorView | null>(null);
  const notify = useNotify();
  const { status, scheduleSave } = useAutoSave(onSaveAction);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: decodeMem(initialData),
        extensions: [
          glyphPathsFacet.of(glyphPaths),
          singleLine,
          Prec.highest(keymap.of([{ key: "Enter", run: () => true }])),
          prgEditorExtensions(
            MEM_MAX_CHARS,
            () => {
              setLength(view.state.doc.length);
              setDocVersion((version) => version + 1);
              scheduleSave(encodeMem(view.state.doc.toString()));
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
    setView(view);

    return () => {
      view.destroy();
      viewRef.current = null;
      setView(null);
    };
  }, [initialData, glyphPaths, scheduleSave]);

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

  // Keyboard codes that have a PTC character are inserted as that character. The rest have no
  // place in MEM text, so they're skipped.
  function insertCodes(codes: number[]) {
    insertText(
      codes
        .map((code) => PRG_CHARSET[code])
        .filter((text) => text !== undefined && Array.from(text).length === 1 && isPtcCharacter(text))
        .join(""),
    );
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
      case "tab":
        insertText(TAB_SPACES);
        break;
      case "space":
        insertText(" ");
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
    const text = view.state.sliceDoc(from, to);
    try {
      await navigator.clipboard.writeText(text);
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
      if (text) insertText(ptcTextOf(text), "input.paste");
    } catch {
      notify("The clipboard couldn't be read. Press Ctrl+V to paste.");
    }
    view.focus();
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
        <ViewerStatus>{SAVE_STATUS_TEXT[status]}</ViewerStatus>
        <div className="flex items-start gap-2">
          <HistoryButtons
            canUndo={canUndo}
            canRedo={canRedo}
            onUndoAction={() => runCommand(undo)}
            onRedoAction={() => runCommand(redo)}
          />
          <div className="flex flex-col gap-2">
            <Label aria-hidden className="invisible">
              Keyboard
            </Label>
            <Button variant="outline" aria-pressed={keyboardOpen} onClick={toggleKeyboard}>
              Keyboard
            </Button>
          </div>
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
            onFunctionAction={(text) => insertText(text)}
            onCloseAction={closeKeyboard}
          />
        </div>
      )}
      <div className="flex min-h-7 items-center justify-between gap-2 border-t pt-2 font-mono text-xs text-muted-foreground">
        <span className="tabular-nums">
          Ln {position.line}, Col {position.column}
        </span>
        <span className="tabular-nums">
          {length} / {MEM_MAX_CHARS} characters
        </span>
      </div>
    </div>
  );
}
