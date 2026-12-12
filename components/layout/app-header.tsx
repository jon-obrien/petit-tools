"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, ChevronLeft, Settings } from "lucide-react";
import { assetUrl } from "@/lib/base-path";
import { Button } from "@/components/ui/button";
import { ReferenceDialog } from "@/components/reference/reference-dialog";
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
  const [referenceOpen, setReferenceOpen] = useState(false);
  const logo = (
    <Image
      src={assetUrl("/icon.svg")}
      alt=""
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      unoptimized
      className="shrink-0"
    />
  );

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3 sm:px-6">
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
      <div className="ml-auto flex items-center gap-2">
        {actions}
        <ThemeToggle />
        <Button variant="ghost" size="icon-sm" aria-label="Function guide" onClick={() => setReferenceOpen(true)}>
          <BookOpen />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Open settings" onClick={() => setSettingsOpen(true)}>
          <Settings />
        </Button>
      </div>
      <SettingsDialog open={settingsOpen} onOpenChangeAction={setSettingsOpen} />
      <ReferenceDialog open={referenceOpen} onOpenChangeAction={setReferenceOpen} />
    </header>
  );
}
