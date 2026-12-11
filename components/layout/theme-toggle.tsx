"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const cycle = {
  light: "dark",
  dark: "system",
  system: "light",
} as const;

const icons = {
  light: Sun,
  dark: Moon,
  system: Monitor,
} as const;

const labels = {
  light: "Light",
  dark: "Dark",
  system: "System",
} as const;

const subscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const current = (theme ?? "system") as keyof typeof cycle;
  const Icon = icons[current];
  const label = mounted ? `Theme: ${labels[current]}` : "Theme";

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`${label}. Click to change.`}
      title={label}
      onClick={() => setTheme(cycle[current])}
    >
      {mounted && <Icon />}
    </Button>
  );
}
