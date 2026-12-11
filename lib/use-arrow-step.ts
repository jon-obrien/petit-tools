import { useEffect } from "react";

// Focused controls that use the arrow keys themselves, so they don't also step.
const CONTROL_ROLES = ["combobox", "listbox", "slider", "radiogroup", "tablist", "textbox"];

// While enabled, the left and right arrow keys call onStepAction with -1 or +1.
export function useArrowStep(enabled: boolean, onStepAction: (direction: number) => void) {
  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || target?.closest("input, textarea, select")) return;
      const role = target?.closest("[role]")?.getAttribute("role");
      if (role && CONTROL_ROLES.includes(role)) return;
      event.preventDefault();
      onStepAction(event.key === "ArrowRight" ? 1 : -1);
    }

    // Capture, so a dialog that stops key events on the way down doesn't block the arrows.
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [enabled, onStepAction]);
}
