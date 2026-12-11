"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { AcknowledgementList } from "@/components/acknowledgement-list";
import { AppDialog } from "@/components/app-dialog";
import { CollapsibleSection } from "@/components/collapsible-section";
import { Button } from "@/components/ui/button";
import { BUNDLED_FILES, DEPENDENCIES, REFERENCE_SOURCES } from "@/lib/acknowledgements";
import { cn } from "@/lib/utils";

type SettingsTab = "general" | "about";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "about", label: "About" },
];

const themes = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
];

export function SettingsDialog({
  open,
  onOpenChangeAction,
}: {
  open: boolean;
  onOpenChangeAction: (open: boolean) => void;
}) {
  const [tab, setTab] = useState<SettingsTab>("general");

  return (
    <AppDialog
      open={open}
      onOpenChangeAction={onOpenChangeAction}
      title="Settings"
      description="Settings for Petit Tools, and information about it."
      className="sm:max-w-2xl"
    >
      <div className="flex min-w-0 flex-col gap-4 md:flex-row">
        <nav aria-label="Settings sections" className="flex shrink-0 gap-1 overflow-x-auto md:w-40 md:flex-col">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => setTab(item.id)}
              className={cn(
                "shrink-0 px-3 py-2 text-left text-sm hover:bg-muted",
                tab === item.id && "bg-muted font-medium",
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0 flex-1 space-y-6 md:max-h-[60dvh] md:overflow-y-auto md:pr-4">
          {tab === "general" ? <GeneralSettings /> : <AboutSettings />}
        </div>
      </div>
    </AppDialog>
  );
}

function GeneralSettings() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-medium">Theme</h2>
          <p className="text-sm text-muted-foreground">Choose how Petit Tools looks. System follows device setting.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {themes.map((item) => (
            <Button key={item.id} variant={theme === item.id ? "default" : "outline"} onClick={() => setTheme(item.id)}>
              {item.label}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">No other settings yet.</p>
    </div>
  );
}

function AboutSettings() {
  return (
    <div className="space-y-6 text-sm">
      <div className="space-y-2">
        <h2 className="font-medium">Petit Tools</h2>
        <p className="text-muted-foreground">
          A browser-based toolkit for Petit Computer (Nintendo DSi) files. It runs entirely client-side in browser: no
          install, no server, and no uploads. Projects are stored in your browser.
        </p>
      </div>

      <div className="space-y-2">
        <h2 className="font-medium">Disclaimer</h2>
        <p className="text-muted-foreground">
          Petit Computer and all bundled assets (sample programs, fonts, palettes, sounds, and similar) belong to
          SmileBoom Co., Ltd. This project is not affiliated with or endorsed by SmileBoom.
        </p>
      </div>

      <CollapsibleSection
        title="Petit Computer files"
        count={BUNDLED_FILES.length}
        storageKey="petit-tools:section:about-files"
      >
        <AcknowledgementList items={BUNDLED_FILES} />
      </CollapsibleSection>
      <CollapsibleSection
        title="Reference"
        count={REFERENCE_SOURCES.length}
        storageKey="petit-tools:section:about-reference"
      >
        <AcknowledgementList items={REFERENCE_SOURCES} />
      </CollapsibleSection>
      <CollapsibleSection
        title="Dependencies"
        count={DEPENDENCIES.length}
        defaultOpen={false}
        storageKey="petit-tools:section:about-dependencies"
      >
        <AcknowledgementList items={DEPENDENCIES} />
      </CollapsibleSection>
    </div>
  );
}
