"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { AppearanceProvider } from "@/components/appearance-provider";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <AppearanceProvider>{children}</AppearanceProvider>
    </NextThemesProvider>
  );
}
