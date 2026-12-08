"use client";

import { useTheme } from "next-themes";
import { AppDialog } from "@/components/app-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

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
  return (
    <AppDialog
      open={open}
      onOpenChangeAction={onOpenChangeAction}
      title="Settings"
      description="App settings, theme, and information about Petit Tools."
      className="sm:max-w-xl"
    >
      <div className="space-y-2">
        <h2 className="font-medium">Settings</h2>
        <p className="text-sm text-muted-foreground">No settings yet.</p>
      </div>
      <Separator />
      <ThemeSection />
      <Separator />
      <AboutSection />
    </AppDialog>
  );
}

function ThemeSection() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-medium">Theme</h2>
        <p className="text-sm text-muted-foreground">
          Choose how Petit Tools looks. System follows device setting.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {themes.map((item) => (
          <Button
            key={item.id}
            variant={theme === item.id ? "default" : "outline"}
            onClick={() => setTheme(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function AboutSection() {
  return (
    <div className="space-y-6 text-sm">
      <div className="space-y-2">
        <h2 className="font-medium">About</h2>
        <p className="text-muted-foreground">
          Petit Tools is a browser-based toolkit for Petit Computer (Nintendo DSi) files. It
          runs entirely client-side in browser: no install, no server, and no uploads.
          Projects are stored in your browser.
        </p>
      </div>

      <div className="space-y-2">
        <h2 className="font-medium">Disclaimer</h2>
        <p className="text-muted-foreground">
          Petit Computer and all bundled assets (sample programs, fonts,
          palettes, sounds, and similar) belong to SmileBoom Co., Ltd. This
          project is not affiliated with or endorsed by SmileBoom.
        </p>
      </div>
    </div>
  );
}
