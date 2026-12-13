import {
  Decoration,
  EditorView,
  type Command,
  ViewPlugin,
  WidgetType,
  drawSelection,
  keymap,
  lineNumbers,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import {
  ChangeSet,
  EditorSelection,
  EditorState,
  Facet,
  RangeSet,
  RangeSetBuilder,
  StateEffect,
  StateField,
  Transaction,
  type Extension,
  type Text,
} from "@codemirror/state";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  closeSearchPanel,
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
  searchPanelOpen,
} from "@codemirror/search";
import { PRG_KIND_CLASS } from "@/components/viewers/prg-kind-class";
import { PRG_CHARSET, isGlyphPlaceholder } from "@/lib/ptc/charset";
import {
  PRG_MAX_LINE_CHARS,
  PRG_MAX_LINES,
  codeForDocChar,
  isSpecialDocChar,
  prgDisplayOf,
  prgDisplayText,
  prgInsertText,
} from "@/lib/editor/prg-text";
import { highlightPrgLine, type PrgTokenKind } from "@/lib/viewers/prg-highlight";
import { cn } from "@/lib/utils";
import { GLYPH_VIEWBOX } from "@/lib/viewers/glyphs";
import { createSearchPanel } from "@/components/editor/search-panel";

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_BREAK_ATTEMPTS = 8;
const GLYPH_CLASS = "relative inline-block h-[1em] w-[1ch] overflow-hidden align-[-0.2em]";

// The glyph paths from FONT.PTC, one per code. Null until the font has loaded.
export const glyphPathsFacet = Facet.define<string[] | null, string[] | null>({
  combine: (values) => values[0] ?? null,
});

// The editor's INS key switches between insert and overwrite. Overwrite replaces the character to the
// right of the cursor instead of pushing the rest of the line along.
export const setOverwriteEffect = StateEffect.define<boolean>();

export const overwriteField = StateField.define<boolean>({
  create: () => false,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setOverwriteEffect)) value = effect.value;
    }
    return value;
  },
});

// Removes one character before the cursor. CodeMirror's default Backspace removes a whole indent unit (2 spaces)
// at a time inside leading whitespace, which doesn't match PTC's one-character-per-press editing.
export const deleteOneCharBackward: Command = (view) => {
  view.dispatch(
    view.state.changeByRange((range) => {
      if (!range.empty) return { changes: { from: range.from, to: range.to }, range: EditorSelection.cursor(range.from) };
      if (range.head === 0) return { range };
      return { changes: { from: range.head - 1, to: range.head }, range: EditorSelection.cursor(range.head - 1) };
    }),
    { scrollIntoView: true, userEvent: "delete.backward" },
  );
  return true;
};

// FONT.PTC tile 0x0D is the return arrow the device draws at the end of each line.
const LINE_BREAK_GLYPH = 0x0d;

function glyphSvg(path: string) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", GLYPH_VIEWBOX);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("class", "absolute inset-0 m-auto size-[1ch]");
  const shape = document.createElementNS(SVG_NS, "path");
  shape.setAttribute("d", path);
  shape.setAttribute("fill", "currentColor");
  svg.append(shape);
  return svg;
}

class LineBreakWidget extends WidgetType {
  constructor(private readonly path: string) {
    super();
  }

  eq(other: LineBreakWidget) {
    return other.path === this.path;
  }

  toDOM() {
    const span = document.createElement("span");
    span.className = cn(GLYPH_CLASS, "text-muted-foreground");
    span.setAttribute("aria-hidden", "true");
    span.append(glyphSvg(this.path));
    return span;
  }
}

class PrgCharWidget extends WidgetType {
  constructor(
    private readonly char: string,
    private readonly path: string | null,
    private readonly kindClass: string | undefined,
  ) {
    super();
  }

  eq(other: PrgCharWidget) {
    return other.char === this.char && other.path === this.path && other.kindClass === this.kindClass;
  }

  toDOM() {
    const text = prgDisplayOf(this.char);
    const span = document.createElement("span");
    if (this.path === null) {
      span.className = this.kindClass ?? "";
      span.textContent = text;
      return span;
    }

    span.className = cn(GLYPH_CLASS, this.kindClass);
    const hidden = document.createElement("span");
    hidden.className = "text-transparent";
    hidden.textContent = text;
    span.append(hidden, glyphSvg(this.path));
    return span;
  }

  ignoreEvent() {
    return false;
  }
}

// Each character's colour, from the same tokenizer the viewer uses. Characters are
// matched by their display text, so placeholders like ⟦0C⟧ count as one token.
function charKinds(text: string): PrgTokenKind[] {
  const displays = Array.from(text, (char) => prgDisplayOf(char));
  const kinds = highlightPrgLine(displays.join("")).flatMap((token) =>
    Array<PrgTokenKind>(token.text.length).fill(token.kind),
  );
  let position = 0;
  return displays.map((display) => {
    const kind = kinds[position] ?? "plain";
    position += display.length;
    return kind;
  });
}

function buildSets(view: EditorView) {
  const paths = view.state.facet(glyphPathsFacet);
  const doc = view.state.doc;
  const all = new RangeSetBuilder<Decoration>();
  const glyphs = new RangeSetBuilder<Decoration>();
  const lineBreakPath = paths?.[LINE_BREAK_GLYPH] ?? null;
  let lastLine = 0;

  for (const range of view.visibleRanges) {
    const first = Math.max(doc.lineAt(range.from).number, lastLine + 1);
    const last = doc.lineAt(range.to).number;
    for (let number = first; number <= last; number++) {
      const line = doc.line(number);
      const text = line.text;
      const kinds = charKinds(text);
      let runStart = -1;
      let runKind: PrgTokenKind = "plain";

      const flush = (end: number) => {
        if (runStart >= 0 && runKind !== "plain") {
          all.add(line.from + runStart, line.from + end, Decoration.mark({ class: PRG_KIND_CLASS[runKind] }));
        }
        runStart = -1;
      };

      for (let i = 0; i < text.length; i++) {
        const char = text.charAt(i);
        if (isSpecialDocChar(char)) {
          flush(i);
          const code = codeForDocChar(char) ?? 0;
          const path = paths && isGlyphPlaceholder(PRG_CHARSET[code]) ? paths[code] : null;
          const replace = Decoration.replace({ widget: new PrgCharWidget(char, path, PRG_KIND_CLASS[kinds[i]]) });
          all.add(line.from + i, line.from + i + 1, replace);
          glyphs.add(line.from + i, line.from + i + 1, replace);
          continue;
        }
        if (runStart < 0 || kinds[i] !== runKind) {
          flush(i);
          runKind = kinds[i];
          runStart = i;
        }
      }
      flush(text.length);
      if (lineBreakPath) {
        all.add(line.to, line.to, Decoration.widget({ widget: new LineBreakWidget(lineBreakPath), side: 1 }));
      }
      lastLine = number;
    }
  }

  return { decorations: all.finish(), glyphs: glyphs.finish() };
}

const prgHighlight = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    glyphs: DecorationSet = RangeSet.empty;

    constructor(view: EditorView) {
      ({ decorations: this.decorations, glyphs: this.glyphs } = buildSets(view));
    }

    update(update: ViewUpdate) {
      const pathsChanged = update.startState.facet(glyphPathsFacet) !== update.state.facet(glyphPathsFacet);
      if (update.docChanged || update.viewportChanged || pathsChanged) {
        ({ decorations: this.decorations, glyphs: this.glyphs } = buildSets(update.view));
      }
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
    provide: (plugin) => EditorView.atomicRanges.of((view) => view.plugin(plugin)?.glyphs ?? RangeSet.empty),
  },
);

// Typed or pasted text is mapped to the PRG character set, and anything it can't show is dropped.
// The program can't grow past the character limit, so pasted text is cut to fit.
// A change is refused if it adds lines past the limit, or if it leaves a line too long that was
// not already that long. Joining two lines by deleting a line break counts, and deleting text
// from a line that is already too long is allowed.
function exceedsLineLimits(before: Text, after: Text, changes: ChangeSet) {
  if (after.lines > PRG_MAX_LINES && after.lines > before.lines) return true;
  let exceeds = false;
  changes.iterChanges((fromA, toA, fromB, toB) => {
    const longestAfter = longestLineIn(after, fromB, toB);
    if (longestAfter > PRG_MAX_LINE_CHARS && longestAfter > longestLineIn(before, fromA, toA)) exceeds = true;
  });
  return exceeds;
}

function longestLineIn(doc: Text, from: number, to: number) {
  let longest = 0;
  for (let number = doc.lineAt(from).number; number <= doc.lineAt(to).number; number++) {
    longest = Math.max(longest, doc.line(number).length);
  }
  return longest;
}

// A paste that would make a line too long is broken into new lines at the line limit. The lines it
// touches are rewritten from their start, so the text after the paste moves onto the new lines too.
function breakPastedLines(doc: Text, change: { from: number; to: number; insert: string }, maxChars: number) {
  const startLine = doc.lineAt(change.from);
  const endLine = doc.lineAt(change.to);
  const before = doc.sliceString(startLine.from, change.from);
  const after = doc.sliceString(change.to, endLine.to);
  const removed = endLine.to - startLine.from;
  let insert = change.insert;

  for (let attempt = 0; attempt < MAX_BREAK_ATTEMPTS; attempt++) {
    const cursor = before.length + insert.length;
    const wrapped = wrapAtLineLimit(before + insert + after, cursor);
    const newLength = doc.length - removed + wrapped.text.length;
    const newLines = doc.lines - (endLine.number - startLine.number) + wrapped.text.split("\n").length - 1;
    if (newLines > PRG_MAX_LINES && newLines > doc.lines) return null;
    if (newLength <= maxChars) {
      return {
        changes: { from: startLine.from, to: endLine.to, insert: wrapped.text },
        selection: { anchor: startLine.from + wrapped.cursor },
        userEvent: "input.paste",
        scrollIntoView: true,
      };
    }
    const excess = newLength - maxChars;
    insert = insert.slice(0, Math.max(0, insert.length - excess));
    if (insert.length === 0) return null;
  }

  return null;
}

// Adds a line break before any character that would go past the line limit. Returns where the cursor
// index lands in the new text.
function wrapAtLineLimit(text: string, cursor: number) {
  let out = "";
  let column = 0;
  let cursorOut = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === cursor) cursorOut = out.length;
    if (i === text.length) break;
    const char = text.charAt(i);
    if (char === "\n") {
      out += char;
      column = 0;
      continue;
    }
    if (column === PRG_MAX_LINE_CHARS) {
      out += "\n";
      column = 0;
    }
    out += char;
    column++;
  }
  return { text: out, cursor: cursorOut };
}

export function prgInputFilter(maxChars: number): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    if (!transaction.docChanged) return transaction;

    const before = transaction.startState.doc;
    const overwrite = transaction.startState.field(overwriteField, false) && !transaction.isUserEvent("input.paste");
    let room = maxChars - before.length;
    let changed = false;
    let overwritten: number | null = null;
    const changes: { from: number; to: number; insert: string }[] = [];

    transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
      const raw = inserted.toString();
      // Overwrite deletes the same number of characters the edit would insert. It only applies to a
      // plain insertion inside one line; pastes and line breaks keep their normal behaviour.
      const mapped = prgInsertText(raw, Number.MAX_SAFE_INTEGER);
      const line = before.lineAt(fromA);
      const overwriteTo =
        overwrite && fromA === toA && mapped.length > 0 && !mapped.includes("\n") && fromA < line.to
          ? Math.min(fromA + mapped.length, line.to)
          : toA;
      const deleted = overwriteTo - fromA;
      const insert = prgInsertText(raw, Math.max(0, room + deleted));
      room += deleted - insert.length;
      if (insert !== raw || overwriteTo !== toA) changed = true;
      if (overwriteTo !== toA) overwritten = fromA + insert.length;
      changes.push({ from: fromA, to: overwriteTo, insert });
    });

    const applied = ChangeSet.of(changes, before.length);
    if (exceedsLineLimits(transaction.startState.doc, applied.apply(transaction.startState.doc), applied)) {
      const pasted = transaction.isUserEvent("input.paste") && changes.length === 1;
      return (pasted && breakPastedLines(transaction.startState.doc, changes[0], maxChars)) || [];
    }
    if (!changed) return transaction;
    return {
      changes,
      ...(overwritten === null ? {} : { selection: EditorSelection.cursor(overwritten) }),
      userEvent: transaction.annotation(Transaction.userEvent),
      scrollIntoView: transaction.scrollIntoView,
    };
  });
}

const prgTheme = EditorView.theme({
  "&": { height: "100%", fontSize: "inherit", backgroundColor: "transparent", color: "inherit" },
  "&.cm-focused": { outline: "none" },
  ".cm-panels": { backgroundColor: "var(--popover)", color: "var(--popover-foreground)", borderColor: "var(--border)" },
  ".cm-panels-top": { borderBottom: "1px solid var(--border)" },
  ".cm-searchMatch": { backgroundColor: "var(--accent)" },
  ".cm-searchMatch-selected": { backgroundColor: "var(--muted)", outline: "1px solid currentColor" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "inherit" },
  ".cm-content": { caretColor: "currentColor", padding: "0.5rem 0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "currentColor", borderLeftWidth: "2px" },
  "&.cm-overwrite .cm-cursor, &.cm-overwrite .cm-dropCursor": { borderLeftWidth: "0.65em", opacity: "0.75" },
  ".cm-line": { padding: "0 0.75rem" },
  ".cm-gutters": {
    backgroundColor: "transparent",
    color: "var(--muted-foreground)",
    borderRight: "1px solid var(--border)",
    userSelect: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 0.5rem", minWidth: "3rem", textAlign: "right" },
  ".cm-activeLineGutter": { backgroundColor: "transparent" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--accent)" },
});

export function prgEditorExtensions(
  maxChars: number,
  onChange?: () => void,
  onCursor?: (state: EditorState) => void,
): Extension[] {
  return [
    lineNumbers(),
    history(),
    drawSelection(),
    EditorView.lineWrapping,
    keymap.of([
      { key: "Backspace", run: deleteOneCharBackward },
      { key: "Shift-Backspace", run: deleteOneCharBackward },
      ...defaultKeymap,
      ...historyKeymap, ...searchKeymap, { key: "Escape", run: closeSearchPanel },
    ]),
    search({ top: true, createPanel: createSearchPanel }),
    // Ctrl+F toggles the search bar even when its input has focus, instead of opening the browser's search.
    EditorView.domEventHandlers({
      keydown(event, view) {
        if (event.key.toLowerCase() !== "f" || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) {
          return false;
        }
        event.preventDefault();
        if (searchPanelOpen(view.state)) closeSearchPanel(view);
        else openSearchPanel(view);
        return true;
      },
    }),
    highlightSelectionMatches(),
    prgHighlight,
    overwriteField,
    prgInputFilter(maxChars),
    EditorView.contentAttributes.of({ "aria-label": "Program text" }),
    EditorView.clipboardOutputFilter.of((text) => prgDisplayText(text)),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onChange?.();
      if (update.docChanged || update.selectionSet) onCursor?.(update.state);
    }),
    prgTheme,
  ];
}
