"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Delete,
  Search,
  X,
} from "lucide-react";
import { Glyph } from "@/components/viewers/glyph";
import {
  PTC_KEYBOARD_CODES,
  PTC_KEYBOARD_KEYS,
  type PtcKeyboardAction,
  type PtcKeyboardMode,
  type PtcKeyboardKey,
} from "@/lib/editor/ptc-keyboard";
import { PRG_CHARSET, isGlyphPlaceholder } from "@/lib/ptc/charset";
import { cn } from "@/lib/utils";

const KEYBOARD_WIDTH = 256;
const MAIN_TOP = 48;
const MAIN_HEIGHT = 112;
const ROW_HEIGHT = 24;
const MINI_KEY_HEIGHT = 16;
// The device keys are tall. Squashing the rows vertically gives keys closer to square, with a gap between rows.
const VERTICAL_SCALE = 0.8;

type Mode = "abc" | "symbols" | "kana";
const MODE_OF_ACTION = { "mode-abc": "abc", "mode-symbols": "symbols", "mode-kana": "kana" } as const;
type ArrowDirection = "left" | "right" | "up" | "down";

// `label` is what the key says. `text` is what it inserts.
const FUNCTION_KEYS = [
  { label: "FILE", text: "FILES" },
  { label: "LOAD", text: 'LOAD"' },
  { label: "SAVE", text: 'SAVE"' },
  { label: "CONT", text: "CONT" },
  { label: "RUN", text: "RUN" },
];

// The panel's keys are 32 tall but sit on a 24-unit pitch, so the next row covers the bottom 8.
// The wide keys at the ends of the first and third rows are clipped the same way by their neighbour.
function displayRect(key: PtcKeyboardKey) {
  let width = key.w;
  if (key.x + width > KEYBOARD_WIDTH) width = KEYBOARD_WIDTH - key.x;
  const neighbour = PTC_KEYBOARD_KEYS.find(
    (other) => other !== key && other.y === key.y && other.x > key.x && other.x < key.x + key.w,
  );
  if (neighbour) width = neighbour.x - key.x;
  // The last key in a row runs to the right edge, so the row's outer edge lines up.
  const rowEnd = !PTC_KEYBOARD_KEYS.some((other) => other !== key && other.y === key.y && other.x > key.x);
  if (rowEnd) width = KEYBOARD_WIDTH - key.x;

  return {
    x: key.x,
    y: (key.y - MAIN_TOP) * VERTICAL_SCALE,
    width,
    height: (key.y >= 144 ? MINI_KEY_HEIGHT : ROW_HEIGHT) * VERTICAL_SCALE,
  };
}

function percent(value: number, total: number) {
  return `${(value / total) * 100}%`;
}

function textFor(codes: readonly number[]) {
  return codes.map((code) => PRG_CHARSET[code]).join("");
}

// Codes whose PRG character is a glyph placeholder (such as ⟦7F⟧) are drawn with the font's glyph.
function CodeLabel({ codes, glyphPaths }: { codes: readonly number[]; glyphPaths: string[] | null }) {
  return (
    <>
      {codes.map((code, index) => {
        const text = PRG_CHARSET[code];
        const path = glyphPaths && isGlyphPlaceholder(text) ? glyphPaths[code] : null;
        return path ? (
          <Glyph key={index} text={text} path={path} className="text-[1.5em]" />
        ) : (
          <span key={index} className="truncate">
            {text}
          </span>
        );
      })}
    </>
  );
}

const KEY_CLASS =
  "absolute flex items-center justify-center overflow-hidden border border-border bg-card px-0.5 text-center font-mono leading-none text-card-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40";

const MODIFIER_CLASS = "bg-muted text-foreground";
const ACTIVE_CLASS = "border-primary bg-primary text-primary-foreground hover:bg-primary";

export function PtcKeyboard({
  overwrite,
  findOpen = false,
  glyphPaths,
  onInsertAction,
  onActionAction,
  onCopyAction,
  onPasteAction,
  onArrowAction,
  onFunctionAction,
  onCloseAction,
}: {
  overwrite: boolean;
  findOpen?: boolean;
  glyphPaths: string[] | null;
  onInsertAction: (codes: number[]) => void;
  onActionAction: (action: PtcKeyboardAction) => void;
  onCopyAction: () => void;
  onPasteAction: () => void;
  onArrowAction: (direction: ArrowDirection) => void;
  onFunctionAction: (text: string) => void;
  onCloseAction: () => void;
}) {
  const [mode, setMode] = useState<Mode>("abc");
  // Shift applies to the next key only. Caps stays on until it's pressed again.
  const [shift, setShift] = useState(false);
  // Caps is on by default: uppercase letters and the normal layer.
  const [caps, setCaps] = useState(true);
  // The keyboard layer: normal or toggled. Every Shift or Caps press flips it.
  const [toggled, setToggled] = useState(false);
  const table = PTC_KEYBOARD_CODES[`${mode}${toggled ? "Shift" : ""}` as PtcKeyboardMode];

  function press(key: PtcKeyboardKey) {
    if (key.action) {
      switch (key.action) {
        case "shift":
          // Shift and Caps toggle together, as on the device.
          setShift(!shift);
          setCaps(!caps);
          setToggled(!toggled);
          return;
        case "caps":
          setCaps(!caps);
          setShift(false);
          setToggled(!toggled);
          return;
        case "mode-abc":
        case "mode-symbols":
        case "mode-kana":
          setMode(MODE_OF_ACTION[key.action]);
          setShift(false);
          setCaps(true);
          setToggled(false);
          return;
        default:
          onActionAction(key.action);
          return;
      }
    }

    const codes = table[key.keycode];
    if (!codes) return;
    onInsertAction([...codes]);
    // Shift covers one character: after it, the keyboard returns to the layout it started from.
    if (shift) {
      setShift(false);
      setCaps(!caps);
      setToggled(!toggled);
    }
  }

  function keyContent(key: PtcKeyboardKey) {
    if (key.action === "backspace") return <Delete className="size-[1.35em]" aria-hidden />;
    if (key.action === "search") return <Search className="size-[1.2em]" aria-hidden />;
    const codes = table[key.keycode];
    if (codes) return <CodeLabel codes={codes} glyphPaths={glyphPaths} />;
    return <span className="truncate">{key.label ?? ""}</span>;
  }

  function keyTitle(key: PtcKeyboardKey) {
    if (key.action === "backspace") return "Backspace";
    if (key.action === "delete") return "Delete the character to the right";
    if (key.action === "search") return "Find";
    if (key.action === "insert") return overwrite ? "Switch to insert mode" : "Switch to overwrite mode";
    const codes = table[key.keycode];
    return codes ? textFor(codes) : key.label || "Key";
  }

  function isActive(key: PtcKeyboardKey) {
    if (key.action === "shift") return shift;
    if (key.action === "caps") return caps;
    if (key.action === "mode-abc" || key.action === "mode-symbols" || key.action === "mode-kana") {
      return mode === MODE_OF_ACTION[key.action];
    }
    if (key.action === "search") return findOpen;
    if (key.action === "insert") return overwrite;
    return false;
  }

  return (
    <section
      aria-label="Petit Computer keyboard"
      data-ptc-keyboard
      style={{ containerType: "inline-size" }}
      className="mx-auto flex w-full max-w-2xl shrink-0 select-none flex-col gap-2"
    >
      <div className="grid grid-cols-[repeat(5,1fr)_auto] gap-1">
        {FUNCTION_KEYS.map((item) => (
          <button
            key={item.label}
            type="button"
            title={`Insert ${item.text}`}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onFunctionAction(item.text)}
            className="h-9 overflow-hidden border border-border bg-foreground px-1 font-mono text-[clamp(0.55rem,2.1cqw,0.8rem)] text-background hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          aria-label="Close keyboard"
          title="Close keyboard"
          onPointerDown={(event) => event.preventDefault()}
          onClick={onCloseAction}
          className="flex h-9 items-center justify-center border border-border bg-card px-2 text-card-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div
        className="relative w-full bg-muted/40"
        style={{ aspectRatio: `${KEYBOARD_WIDTH} / ${MAIN_HEIGHT * VERTICAL_SCALE}` }}
      >
        {PTC_KEYBOARD_KEYS.filter((key) => key.y >= MAIN_TOP).map((key) => {
          const rect = displayRect(key);
          const active = isActive(key);
          const title = keyTitle(key);
          return (
            <button
              key={key.keycode}
              type="button"
              title={title}
              aria-label={keyTitle(key)}
              aria-pressed={
                key.action === "shift" ||
                key.action === "caps" ||
                key.action === "mode-abc" ||
                key.action === "mode-symbols" ||
                key.action === "mode-kana" ||
                key.action === "insert" ||
                key.action === "search"
                  ? active
                  : undefined
              }
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => press(key)}
              style={{
                left: percent(rect.x, KEYBOARD_WIDTH),
                top: percent(rect.y, MAIN_HEIGHT * VERTICAL_SCALE),
                width: percent(rect.width, KEYBOARD_WIDTH),
                height: percent(rect.height, MAIN_HEIGHT * VERTICAL_SCALE),
              }}
              className={cn(
                KEY_CLASS,
                key.action && MODIFIER_CLASS,
                active && ACTIVE_CLASS,
                "text-[clamp(0.5rem,2.4cqw,0.95rem)]",
                key.y >= 144 && "text-[clamp(0.45rem,1.8cqw,0.75rem)]",
              )}
            >
              {keyContent(key)}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1" aria-label="Cursor keys">
          <ArrowKey label="Move left" onClick={() => onArrowAction("left")}>
            <ArrowLeft className="size-4" aria-hidden />
          </ArrowKey>
          <ArrowKey label="Move right" onClick={() => onArrowAction("right")}>
            <ArrowRight className="size-4" aria-hidden />
          </ArrowKey>
          <ArrowKey label="Move up" onClick={() => onArrowAction("up")}>
            <ArrowUp className="size-4" aria-hidden />
          </ArrowKey>
          <ArrowKey label="Move down" onClick={() => onArrowAction("down")}>
            <ArrowDown className="size-4" aria-hidden />
          </ArrowKey>
        </div>
        <div className="flex items-center gap-1">
          <UtilityKey label="Copy" onClick={onCopyAction}>
            <Copy className="size-4" aria-hidden />
            <span className="hidden sm:inline">Copy</span>
          </UtilityKey>
          <UtilityKey label="Paste" onClick={onPasteAction}>
            <ClipboardPaste className="size-4" aria-hidden />
            <span className="hidden sm:inline">Paste</span>
          </UtilityKey>
        </div>
      </div>
    </section>
  );
}

function ArrowKey({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center border border-border bg-card text-card-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
    >
      {children}
    </button>
  );
}

function UtilityKey({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex h-8 items-center gap-1 border border-border bg-card px-2 text-xs text-card-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
    >
      {children}
    </button>
  );
}
