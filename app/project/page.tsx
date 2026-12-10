"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { zipSync } from "fflate";
import { AppDialog } from "@/components/app-dialog";
import { AppHeader } from "@/components/layout/app-header";
import { FileBrowser } from "@/components/viewers/file-browser";
import { SplitButton } from "@/components/split-button";
import { PlaceholderButton } from "@/components/placeholder";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { NewFileFields } from "@/components/new-file-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { downloadBlob } from "@/lib/download";
import {
  getSample,
  MAX_PROJECT_NAME_LENGTH,
  PROGRAM_TEMPLATE_SOURCES,
  type Project,
  type SampleProject,
  type UserProject,
} from "@/lib/projects";
import {
  createUserFile,
  deleteUserFile,
  deleteUserProject,
  getUserProject,
  listUserFiles,
  renameUserFile,
  renameUserProject,
  type UserFile,
} from "@/lib/storage/projects";
import { PTC_NAME_LENGTH, parsePtc, ptcFileNameFor, toPtcBytes, type PtcType } from "@/lib/ptc/file";
import { usePtcFiles, type LoadedFile, type LoadResult, type PtcSource } from "@/lib/ptc/load";
import { SYSTEM_FILE_KEYS, systemId, systemKeyOf } from "@/lib/system/files";
import { useSystemFiles } from "@/lib/system/use-system";

const NO_FILES: string[] = [];
const NO_SOURCES: PtcSource[] = [];

type FileAction = { kind: "new"; type: PtcType } | { kind: "rename"; name: string } | { kind: "delete"; name: string };

function userFileResults(files: UserFile[] | undefined): Record<string, LoadResult> {
  const results: Record<string, LoadResult> = {};
  for (const { name, bytes } of files ?? []) {
    try {
      results[name] = { file: parsePtc(bytes), bytes };
    } catch (error) {
      results[name] = error instanceof Error ? error : new Error(String(error));
    }
  }
  return results;
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectWorkspace />
    </Suspense>
  );
}

function sampleSources(sample: SampleProject | undefined): PtcSource[] {
  if (!sample) return NO_SOURCES;
  return sample.files.map((name) => ({ key: name, url: `/assets/${sample.folder}/${name}` }));
}

function downloadSelected(entry: LoadedFile | undefined, name: string | null) {
  if (!entry || !name) return;
  const bytes = toPtcBytes(entry.bytes, entry.file, name);
  downloadBlob(new Blob([new Uint8Array(bytes)]), ptcFileNameFor(name));
}

function downloadProject(projectName: string, entries: { name: string; entry: LoadedFile }[]) {
  const zipped: Record<string, Uint8Array> = {};
  for (const { name, entry } of entries) {
    zipped[ptcFileNameFor(name)] = toPtcBytes(entry.bytes, entry.file, name);
  }
  downloadBlob(new Blob([new Uint8Array(zipSync(zipped))]), `${projectName}.zip`);
}

function ProjectWorkspace() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const sample = id ? getSample(id) : undefined;
  const [userProject, setUserProject] = useState<UserProject | null | undefined>(undefined);
  const [userFiles, setUserFiles] = useState<UserFile[] | undefined>(undefined);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [fileAction, setFileAction] = useState<FileAction | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const sources = useMemo(() => sampleSources(sample), [sample]);
  const sampleLoaded = usePtcFiles(sources);
  const programTemplatesOpen = fileAction?.kind === "new" && fileAction.type === "PRG";
  const programTemplates = usePtcFiles(programTemplatesOpen ? PROGRAM_TEMPLATE_SOURCES : NO_SOURCES);
  const userLoaded = useMemo(() => userFileResults(userFiles), [userFiles]);
  const userNames = useMemo(() => (userFiles ?? []).map((file) => file.name), [userFiles]);
  const system = useSystemFiles();

  useEffect(() => {
    if (!id || getSample(id)) return;
    let active = true;
    getUserProject(id).then(async (project) => {
      const projectFiles = project ? await listUserFiles(project.id) : undefined;
      if (!active) return;
      setUserProject(project ?? null);
      setUserFiles(projectFiles);
    });
    return () => {
      active = false;
    };
  }, [id]);

  async function refreshFiles(projectId: string) {
    setUserFiles(await listUserFiles(projectId));
  }

  const notFound = !sample && (!id || userProject === null);
  if (notFound) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-muted-foreground">Project not found.</p>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to projects
        </Link>
      </div>
    );
  }

  const project: Project | undefined = sample ?? userProject ?? undefined;
  if (!project) return <div className="flex-1" />;

  const files = sample ? sample.files : userNames;
  const loaded = sample ? sampleLoaded : userLoaded;
  const systemKeys = sample?.systemFiles ?? NO_FILES;
  const selectable = [...files, ...systemKeys.map(systemId)];
  const selected = picked && selectable.includes(picked) ? picked : (files[0] ?? null);
  const selectedKey = selected ? systemKeyOf(selected) : null;
  const selectedEntry = selectedKey ? system[selectedKey] : selected ? loaded[selected] : undefined;
  const selectedName = selectedKey ? `${selectedKey}.PTC` : selected;
  const downloadable = selectedEntry && !(selectedEntry instanceof Error) ? selectedEntry : undefined;
  const loadedFiles = files.flatMap((name) => {
    const entry = loaded[name];
    return entry && !(entry instanceof Error) ? [{ name, entry }] : [];
  });
  const systemFiles = systemKeys.flatMap((key) => {
    const entry = system[key];
    return entry && !(entry instanceof Error) ? [{ name: key, entry }] : [];
  });
  const projectReady =
    files.length > 0 && loadedFiles.length === files.length && systemFiles.length === systemKeys.length;
  const isUser = project.kind === "user";
  const templateFiles = programTemplatesOpen ? programTemplates : system;
  const newFileTemplates = programTemplatesOpen
    ? PROGRAM_TEMPLATE_SOURCES.map((source) => source.key)
    : fileAction?.kind === "new"
      ? SYSTEM_FILE_KEYS.filter((key) => {
          const entry = system[key];
          return entry && !(entry instanceof Error) && entry.file.type === fileAction.type;
        })
      : [];

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader
        backHref="/"
        actions={
          <>
            <PlaceholderButton size="sm" variant="outline">
              Save
            </PlaceholderButton>
            <div className="flex">
              <SplitButton
                size="sm"
                variant="outline"
                disabled={!downloadable}
                menuDisabled={!projectReady}
                menuAriaLabel="More download options"
                onClickAction={() => downloadSelected(downloadable, selectedName)}
                menu={
                  <DropdownMenuItem
                    className="whitespace-nowrap"
                    onClick={() => downloadProject(project.name, [...loadedFiles, ...systemFiles])}
                  >
                    Download project (.zip)
                  </DropdownMenuItem>
                }
              >
                <Download />
                Download file
              </SplitButton>
            </div>
            {project.kind === "user" && (
              <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            )}
          </>
        }
      >
        <Separator orientation="vertical" className="h-5" />
        <h1 className="min-w-0">
          {project.kind === "user" ? (
            <button
              type="button"
              title="Rename project"
              onClick={() => setRenameOpen(true)}
              className="group flex min-w-0 items-center gap-2 px-2 py-1 hover:bg-accent"
            >
              <span className="truncate font-semibold">{project.name}</span>
              <Pencil className="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          ) : (
            <span className="block truncate font-semibold">{project.name}</span>
          )}
        </h1>
      </AppHeader>

      <FileBrowser
        names={files}
        systemKeys={systemKeys}
        loaded={loaded}
        system={system}
        selected={selected}
        onSelectAction={setPicked}
        onNewFileAction={isUser ? (type) => setFileAction({ kind: "new", type }) : undefined}
        onRenameAction={isUser ? (name) => setFileAction({ kind: "rename", name }) : undefined}
        onDeleteAction={isUser ? (name) => setFileAction({ kind: "delete", name }) : undefined}
        labelAction={isUser ? (name) => `${name}.PTC` : undefined}
      />

      {isUser && (
        <>
          <AppDialog
            open={fileAction?.kind === "new"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title={fileAction?.kind === "new" ? `New ${fileAction.type} file` : "New file"}
            description={`Files are stored in this browser. Names use up to ${PTC_NAME_LENGTH} letters or digits.`}
            confirmLabel="Create"
            onConfirmAction={async (data) => {
              if (fileAction?.kind !== "new") return;
              const templateKey = String(data.get("template") ?? "");
              const source = templateKey ? templateFiles[templateKey] : undefined;
              if (templateKey && (!source || source instanceof Error)) {
                throw new Error("That template hasn't loaded yet. Try again in a moment.");
              }
              const templateData = source && !(source instanceof Error) ? source.file.data : undefined;
              const created = await createUserFile(
                project.id,
                String(data.get("name") ?? ""),
                fileAction.type,
                templateData,
              );
              await refreshFiles(project.id);
              setPicked(created.name);
            }}
          >
            <NewFileFields templates={newFileTemplates} />
          </AppDialog>
          <AppDialog
            open={fileAction?.kind === "rename"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title="Rename file"
            description={`Names use up to ${PTC_NAME_LENGTH} letters or digits.`}
            confirmLabel="Save"
            onConfirmAction={async (data) => {
              if (fileAction?.kind !== "rename") return;
              const renamed = await renameUserFile(project.id, fileAction.name, String(data.get("name") ?? ""));
              await refreshFiles(project.id);
              setPicked(renamed);
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="file-name">Name</Label>
              <Input
                id="file-name"
                name="name"
                defaultValue={fileAction?.kind === "rename" ? fileAction.name : ""}
                autoFocus
                maxLength={PTC_NAME_LENGTH}
                className="font-mono"
              />
            </div>
          </AppDialog>
          <AppDialog
            open={fileAction?.kind === "delete"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title="Delete file?"
            description={`"${fileAction?.kind === "delete" ? fileAction.name : ""}.PTC" will be removed from this browser. This cannot be undone.`}
            confirmLabel="Delete"
            destructive
            onConfirmAction={async () => {
              if (fileAction?.kind !== "delete") return;
              await deleteUserFile(project.id, fileAction.name);
              await refreshFiles(project.id);
              setPicked(null);
            }}
          />
          <AppDialog
            open={renameOpen}
            onOpenChangeAction={setRenameOpen}
            title="Rename project"
            description="The new name is saved in this browser."
            confirmLabel="Save"
            onConfirmAction={async (data) => {
              const name = String(data.get("name") ?? "").trim();
              if (name === project.name) return;
              setUserProject(await renameUserProject(project.id, name));
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="project-name">Name</Label>
              <Input
                id="project-name"
                name="name"
                defaultValue={project.name}
                autoFocus
                maxLength={MAX_PROJECT_NAME_LENGTH}
              />
            </div>
          </AppDialog>
          <AppDialog
            open={deleteOpen}
            onOpenChangeAction={setDeleteOpen}
            title="Delete project?"
            description={`"${project.name}" will be removed from this browser. This cannot be undone.`}
            confirmLabel="Delete"
            destructive
            onConfirmAction={async () => {
              await deleteUserProject(project.id);
              router.push("/");
            }}
          />
        </>
      )}
    </div>
  );
}
