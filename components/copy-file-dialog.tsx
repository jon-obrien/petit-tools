"use client";

import { useState } from "react";
import { AppDialog } from "@/components/app-dialog";
import { SelectField } from "@/components/select-field";
import { Label } from "@/components/ui/label";
import type { UserProject } from "@/lib/projects";

const NEW_PROJECT = "new";

// Picks the user project a read-only file is copied into. NEW_PROJECT makes a new project for the copy.
export function CopyFileDialog({
  fileName,
  projects,
  onOpenChangeAction,
  onConfirmAction,
}: {
  fileName: string;
  projects: UserProject[];
  onOpenChangeAction: (open: boolean) => void;
  onConfirmAction: (target: UserProject | null) => Promise<void>;
}) {
  const [choice, setChoice] = useState<string>(projects[0]?.id ?? NEW_PROJECT);
  const options = [
    ...projects.map((project) => ({ value: project.id, label: project.name })),
    { value: NEW_PROJECT, label: "New project" },
  ];

  return (
    <AppDialog
      open
      onOpenChangeAction={onOpenChangeAction}
      title={`Copy ${fileName} to my project`}
      description="The copy is saved in this browser and can be edited. The original stays as it is."
      confirmLabel="Copy"
      onConfirmAction={async () => {
        await onConfirmAction(projects.find((project) => project.id === choice) ?? null);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="copy-target">Project</Label>
        <SelectField id="copy-target" value={choice} options={options} onChangeAction={setChoice} />
      </div>
    </AppDialog>
  );
}
