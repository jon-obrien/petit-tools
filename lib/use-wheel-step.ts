import { useEffect, useRef, type RefObject } from "react";

// Wheel steps are spaced out so one trackpad swipe moves one step, not many.
const WHEEL_STEP_INTERVAL_MS = 150;

// While enabled, scrolling over the element calls onStepAction with +1 (down) or -1 (up).
// The page doesn't scroll underneath while the wheel is over the element.
export function useWheelStep(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  onStepAction: (direction: number) => void,
) {
  const lastStep = useRef(0);

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;

    function onWheel(event: WheelEvent) {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const now = Date.now();
      if (now - lastStep.current < WHEEL_STEP_INTERVAL_MS) return;
      lastStep.current = now;
      onStepAction(event.deltaY > 0 ? 1 : -1);
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [ref, enabled, onStepAction]);
}
