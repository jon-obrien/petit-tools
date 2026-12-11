"use client";

import { useState, type KeyboardEvent } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";

const DIGITS_ONLY = /\D/g;
const MAX_DIGITS = 3;
const SLIDER_STEP = 1;

function firstValue(next: number | readonly number[]) {
  return typeof next === "number" ? next : next[0];
}

// A 0-max value shown as a slider and a number box. Typing is held as a draft until Enter or leaving the
// box, and a slider drag is held until it's released, so each finished change is one edit.
export function ChannelField({
  id,
  label,
  value,
  max,
  onCommitAction,
  onPreviewAction,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  onCommitAction: (value: number) => void;
  onPreviewAction: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState<number | string | null>(null);
  const shown = draft === null ? value : draft;
  const sliderValue = typeof shown === "number" ? shown : Number(shown) || 0;

  function changeDraft(next: number | string | null) {
    setDraft(next);
    const number = next === null || String(next) === "" ? NaN : Math.min(max, Math.max(0, Math.round(Number(next))));
    onPreviewAction(Number.isNaN(number) ? null : number);
  }

  function commit(next: number | string) {
    const number = Math.min(max, Math.max(0, Math.round(Number(next))));
    changeDraft(null);
    if (!Number.isNaN(number) && String(next) !== "") onCommitAction(number);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") commit(event.currentTarget.value);
    if (event.key === "Escape") changeDraft(null);
  }

  return (
    <div className="flex items-center gap-3">
      <Label htmlFor={id} className="w-14">
        {label}
      </Label>
      <Slider
        aria-label={label}
        className="min-w-0 flex-1"
        value={[sliderValue]}
        min={0}
        max={max}
        step={SLIDER_STEP}
        onValueChange={(next) => changeDraft(firstValue(next))}
        onValueCommitted={(next) => commit(firstValue(next))}
      />
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={MAX_DIGITS}
        className="w-14 text-right"
        value={String(shown)}
        onChange={(event) => changeDraft(event.target.value.replace(DIGITS_ONLY, ""))}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
