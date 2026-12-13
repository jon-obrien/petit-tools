import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  replaceAll,
  replaceNext,
  setSearchQuery,
} from "@codemirror/search";
import type { EditorView, Panel, ViewUpdate } from "@codemirror/view";

const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  down: "m6 9 6 6 6-6",
  up: "m18 15-6-6-6 6",
  right: "m9 18 6-6-6-6",
  close: "M18 6 6 18M6 6l12 12",
};
const ICON_CLASS = "size-4";
const CLOSE_ICON_CLASS = "size-5";
const BUTTON_CLASS =
  "inline-flex h-7 shrink-0 items-center justify-center border border-transparent px-2 hover:bg-accent";
const ICON_BUTTON_CLASS = "inline-flex size-7 shrink-0 items-center justify-center hover:bg-accent";
const TEXT_BUTTON_CLASS = `${BUTTON_CLASS} border-border`;
const INPUT_CLASS =
  "min-w-0 flex-1 border border-border bg-transparent px-2 py-1 font-mono outline-none focus-visible:border-ring";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function icon(name: keyof typeof ICON_PATHS, className: string) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  svg.append(path);
  return svg;
}

function iconButton(label: string, name: keyof typeof ICON_PATHS, className = ICON_BUTTON_CLASS) {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.append(icon(name, name === "close" ? CLOSE_ICON_CLASS : ICON_CLASS));
  return button;
}

function textButton(label: string, className = TEXT_BUTTON_CLASS) {
  const button = element("button", className);
  button.type = "button";
  button.textContent = label;
  return button;
}

// The panel replaces CodeMirror's default. It keeps the find box, next and previous, a regular
// expression toggle, and an expandable replace row. Everything else from the default panel is left out.
export function createSearchPanel(view: EditorView): Panel {
  const dom = element(
    "div",
    "flex flex-col gap-1.5 border-b border-border bg-popover p-2 text-xs text-popover-foreground",
  );
  const findRow = element("div", "flex items-center gap-1");
  const replaceRow = element("div", "hidden items-center gap-1 pl-8");

  const toggleReplace = iconButton("Show replace", "right", `${ICON_BUTTON_CLASS} transition-transform`);
  const find = element("input", INPUT_CLASS);
  find.placeholder = "Find";
  find.setAttribute("aria-label", "Find");
  find.setAttribute("main-field", "true");
  const regexp = textButton(".*", `${TEXT_BUTTON_CLASS} font-mono aria-pressed:bg-accent`);
  regexp.setAttribute("aria-pressed", "false");
  regexp.title = "Use regular expression";
  const previous = iconButton("Previous match", "up");
  const next = iconButton("Next match", "down");
  const close = iconButton("Close search", "close", `${ICON_BUTTON_CLASS} size-8`);

  const replace = element("input", INPUT_CLASS);
  replace.placeholder = "Replace";
  replace.setAttribute("aria-label", "Replace");
  const replaceOne = textButton("Replace");
  const replaceEvery = textButton("Replace all");

  // A read-only view has nothing to replace, so the replace toggle isn't offered.
  const replaceToggle = view.state.readOnly ? [] : [toggleReplace];
  findRow.append(...replaceToggle, find, regexp, previous, next, close);
  replaceRow.append(replace, replaceOne, replaceEvery);
  dom.append(findRow, replaceRow);

  let last = getSearchQuery(view.state);
  let replaceOpen = false;

  function show(query: SearchQuery) {
    last = query;
    find.value = query.search;
    replace.value = query.replace;
    regexp.setAttribute("aria-pressed", String(query.regexp));
  }

  function commit() {
    const query = new SearchQuery({
      search: find.value,
      replace: replace.value,
      regexp: regexp.getAttribute("aria-pressed") === "true",
    });
    last = query;
    view.dispatch({ effects: setSearchQuery.of(query) });
  }

  function setReplaceOpen(open: boolean) {
    replaceOpen = open;
    replaceRow.classList.toggle("hidden", !open);
    replaceRow.classList.toggle("flex", open);
    toggleReplace.classList.toggle("rotate-90", open);
    toggleReplace.setAttribute("aria-expanded", String(open));
    toggleReplace.setAttribute("aria-label", open ? "Hide replace" : "Show replace");
    if (open) replace.focus();
  }

  show(last);
  setReplaceOpen(false);

  find.addEventListener("input", commit);
  replace.addEventListener("input", commit);
  // Ctrl+F in the panel closes it, as it toggles the bar from the editor.
  const closesOnFind = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== "f" || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return false;
    event.preventDefault();
    closeAndFocus();
    return true;
  };
  find.addEventListener("keydown", (event) => {
    if (closesOnFind(event)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.shiftKey) findPrevious(view);
      else findNext(view);
    }
    if (event.key === "Escape") closeAndFocus();
  });
  replace.addEventListener("keydown", (event) => {
    if (closesOnFind(event)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      replaceNext(view);
    }
    if (event.key === "Escape") closeAndFocus();
  });

  regexp.addEventListener("click", () => {
    regexp.setAttribute("aria-pressed", String(regexp.getAttribute("aria-pressed") !== "true"));
    commit();
    find.focus();
  });
  previous.addEventListener("click", () => findPrevious(view));
  next.addEventListener("click", () => findNext(view));
  toggleReplace.addEventListener("click", () => setReplaceOpen(!replaceOpen));
  replaceOne.addEventListener("click", () => replaceNext(view));
  replaceEvery.addEventListener("click", () => replaceAll(view));
  close.addEventListener("click", closeAndFocus);

  function closeAndFocus() {
    closeSearchPanel(view);
    view.focus();
  }

  return {
    dom,
    top: true,
    mount() {
      find.focus();
      find.select();
    },
    update(update: ViewUpdate) {
      const query = getSearchQuery(update.state);
      if (!query.eq(last)) show(query);
    },
  };
}
