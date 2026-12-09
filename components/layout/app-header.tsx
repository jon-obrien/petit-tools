"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsDialog } from "@/components/settings-dialog";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const LOGO_WIDTH = 18;
const LOGO_HEIGHT = 24;

export function AppHeader({
  children,
  actions,
  backHref,
}: {
  children: ReactNode;
  actions?: ReactNode;
  backHref?: string;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const logo = <Image src="/icon.svg" alt="" width={LOGO_WIDTH} height={LOGO_HEIGHT} unoptimized className="shrink-0" />;

  return (
    <header className="flex items-center justify-between gap-4 border-b px-6 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Back to projects"
            className="group flex shrink-0 items-center gap-2 p-1 hover:bg-accent"
          >
            <ChevronLeft className="size-4" />
            {logo}
            <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm opacity-0 transition-all duration-150 group-hover:max-w-24 group-hover:opacity-100">
              Projects
            </span>
          </Link>
        ) : (
          logo
        )}
        {children}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Open settings"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings />
        </Button>
      </div>
      <SettingsDialog open={settingsOpen} onOpenChangeAction={setSettingsOpen} />
    </header>
  );
}
