"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@/components/app-dialog";
import { FileTypeBadge } from "@/components/file-type-badge";
import { SelectField, type SelectFieldOption } from "@/components/select-field";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readImportFiles, suggestedProjectName, type ImportEntry } from "@/lib/import";
import { MAX_PROJECT_NAME_LENGTH, type UserProject } from "@/lib/projects";
import { normalizeFileName, PTC_NAME_LENGTH, validateFileName } from "@/lib/ptc/file";
import {
  createUserProjectWithFiles,
  listUserFiles,
  listUserProjects,
  writeUserFiles,
  type ImportedFile,
} from "@/lib/storage/projects";

export type ImportTarget = { kind: "new" } | { kind: "project"; projectId: string; existingNames: string[] };

export type ImportResult = { projectId: string; names: string[] };

type Action = "skip" | "replace" | "rename" | "add";
type Decision = { action: Action; newName: string };
type Row = { entry: ImportEntry; action: Action; name: string | null; conflict: boolean; problem: string | null };

const ACCEPT = ".ptc,.prg,.zip,.7z";
const DEFAULT_DECISION: Decision = { action: "skip", newName: "" };
const NEW_PROJECT = "new";

const CONFLICT_OPTIONS: SelectFieldOption<string>[] = [
  { value: "skip", label: "Skip" },
  { value: "replace", label: "Replace" },
  { value: "rename", label: "Rename" },
];

// Works out what each file will do. Files with a name already in the project start as Skip.
function planRows(entries: ImportEntry[], existing: Set<string>, decisions: Record<string, Decision>): Row[] {
  const rows: Row[] = entries.map((entry) => {
    if (!entry.name || !entry.type || !entry.data) {
      return { entry, action: "skip", name: null, conflict: false, problem: entry.error };
    }
    if (!existing.has(entry.name)) return { entry, action: "add", name: entry.name, conflict: false, problem: null };

    const decision = decisions[entry.id] ?? DEFAULT_DECISION;
    if (decision.action !== "rename") {
      return { entry, action: decision.action, name: entry.name, conflict: true, problem: null };
    }
    try {
      const name = validateFileName(normalizeFileName(decision.newName));
      const problem = existing.has(name) ? "A file with that name already exists." : null;
      return { entry, action: "rename", name, conflict: true, problem };
    } catch (err) {
      const problem = err instanceof Error ? err.message : "Enter a valid name.";
      return { entry, action: "rename", name: null, conflict: true, problem };
    }
  });

  const seen = new Set<string>();
  for (const row of rows) {
    if (row.action === "skip" || !row.name || row.problem) continue;
    if (seen.has(row.name)) row.problem = "Another file in this import has the same name.";
    seen.add(row.name);
  }
  return rows;
}

function writesFor(rows: Row[]): ImportedFile[] {
  return rows.flatMap((row) => {
    if (row.action === "skip" || row.problem || !row.name || !row.entry.type || !row.entry.data) return [];
    return [{ name: row.name, type: row.entry.type, data: row.entry.data, replace: row.action === "replace" }];
  });
}

// Imports .PTC, .PRG, .zip and .7z files either into a new project or into an existing one.
// Without a target, the dialog asks where to put them. Name clashes are settled per file before anything is written.
export function ImportDialog({
  open,
  onOpenChangeAction,
  target: fixedTarget,
  initialEntries,
  onImportedAction,
}: {
  open: boolean;
  onOpenChangeAction: (open: boolean) => void;
  target?: ImportTarget;
  initialEntries?: ImportEntry[];
  onImportedAction: (result: ImportResult) => void;
}) {
  const [entries, setEntries] = useState<ImportEntry[] | null>(initialEntries ?? null);
  const [reading, setReading] = useState(false);
  const [projectName, setProjectName] = useState(() =>
    initialEntries ? suggestedProjectName(initialEntries.map((entry) => entry.source)) : "",
  );
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [projects, setProjects] = useState<UserProject[]>([]);
  const [chosenId, setChosenId] = useState(NEW_PROJECT);
  const [chosenNames, setChosenNames] = useState<{ projectId: string; names: string[] } | null>(null);

  useEffect(() => {
    if (!open || fixedTarget) return;
    listUserProjects().then(setProjects);
  }, [open, fixedTarget]);

  useEffect(() => {
    if (fixedTarget || chosenId === NEW_PROJECT) return;
    let current = true;
    listUserFiles(chosenId).then((files) => {
      if (current) setChosenNames({ projectId: chosenId, names: files.map((file) => file.name) });
    });
    return () => {
      current = false;
    };
  }, [chosenId, fixedTarget]);

  const creating = fixedTarget ? fixedTarget.kind === "new" : chosenId === NEW_PROJECT;
  const target: ImportTarget | null =
    fixedTarget ??
    (creating
      ? { kind: "new" }
      : chosenNames?.projectId === chosenId
        ? { kind: "project", projectId: chosenId, existingNames: chosenNames.names }
        : null);

  const existing = new Set(target?.kind === "project" ? target.existingNames : []);
  const rows = entries ? planRows(entries, existing, decisions) : [];
  const writes = writesFor(rows);
  const newNameValid =
    !creating || (projectName.trim().length > 0 && projectName.trim().length <= MAX_PROJECT_NAME_LENGTH);
  const blocked = rows.some((row) => row.action !== "skip" && row.problem !== null);
  const confirmDisabled = writes.length === 0 || blocked || !newNameValid || target === null;

  const projectOptions: SelectFieldOption<string>[] = [
    { value: NEW_PROJECT, label: "New project" },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ];

  async function chooseFiles(files: File[]) {
    setReading(true);
    try {
      setEntries(await readImportFiles(files));
      setDecisions({});
      if (target?.kind === "new") setProjectName(suggestedProjectName(files.map((file) => file.name)));
    } finally {
      setReading(false);
    }
  }

  function setDecision(id: string, decision: Partial<Decision>) {
    setDecisions((current) => ({ ...current, [id]: { ...(current[id] ?? DEFAULT_DECISION), ...decision } }));
  }

  async function importFiles() {
    if (!target) return;
    if (target.kind === "new") {
      const project = await createUserProjectWithFiles(projectName.trim(), writes);
      onImportedAction({ projectId: project.id, names: writes.map((file) => file.name) });
      return;
    }
    await writeUserFiles(target.projectId, writes);
    onImportedAction({ projectId: target.projectId, names: writes.map((file) => file.name) });
  }

  return (
    <AppDialog
      open={open}
      onOpenChangeAction={onOpenChangeAction}
      title={fixedTarget?.kind === "new" ? "Import project" : "Import files"}
      description="Files are stored in this browser. Names use up to 8 letters, digits or underscores."
      confirmLabel="Import"
      confirmDisabled={confirmDisabled}
      className="max-h-[85dvh] overflow-y-auto pr-4 sm:max-w-xl"
      onConfirmAction={importFiles}
    >
      {entries === null ? (
        <UploadDropzone
          id="import-files"
          accept={ACCEPT}
          multiple
          onFilesAction={(files) => void chooseFiles(files)}
          title="Choose .PTC, .PRG, .zip or .7z files"
          hint={reading ? "Reading files…" : "Click here or drop files to choose them."}
        />
      ) : (
        <div className="space-y-4">
          {!fixedTarget && (
            <div className="space-y-2">
              <Label htmlFor="import-target">Import into</Label>
              <SelectField id="import-target" value={chosenId} options={projectOptions} onChangeAction={setChosenId} />
            </div>
          )}

          {creating && (
            <div className="space-y-2">
              <Label htmlFor="import-project-name">Project name</Label>
              <Input
                id="import-project-name"
                name="name"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                maxLength={MAX_PROJECT_NAME_LENGTH}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              {writes.length} of {entries.length} will be imported
            </span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEntries(null)}>
              Choose other files
            </Button>
          </div>

          <div className="grid max-h-64 gap-2 overflow-y-auto pr-3">
            {rows.map((row) => (
              <div key={row.entry.id} className="flex min-w-0 flex-wrap items-center gap-2 border p-2 text-sm">
                {row.entry.type && <FileTypeBadge type={row.entry.type} />}
                <span className="min-w-0 flex-1 truncate font-mono">{row.name ?? row.entry.source}</span>
                {row.conflict && (
                  <div className="flex items-center gap-2">
                    <SelectField
                      value={decisions[row.entry.id]?.action ?? "skip"}
                      options={CONFLICT_OPTIONS}
                      onChangeAction={(value) => setDecision(row.entry.id, { action: value as Action })}
                    />
                    {decisions[row.entry.id]?.action === "rename" && (
                      <Input
                        aria-label={`New name for ${row.entry.name}`}
                        value={decisions[row.entry.id]?.newName ?? ""}
                        maxLength={PTC_NAME_LENGTH}
                        onChange={(event) => setDecision(row.entry.id, { newName: event.target.value })}
                        className="w-28 font-mono"
                      />
                    )}
                  </div>
                )}
                {!row.conflict && row.action === "add" && <span className="text-muted-foreground">New</span>}
                {row.problem && <p className="w-full text-destructive">{row.problem}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </AppDialog>
  );
}
