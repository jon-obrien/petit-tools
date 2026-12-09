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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { downloadBlob } from "@/lib/download";
import { getSample, MAX_PROJECT_NAME_LENGTH, type Project, type SampleProject, type UserProject } from "@/lib/projects";
import { deleteUserProject, getUserProject, renameUserProject } from "@/lib/storage/projects";
import { ptcFileNameFor, toPtcBytes } from "@/lib/ptc/file";
import { usePtcFiles, type LoadedFile, type PtcSource } from "@/lib/ptc/load";
import { systemKeyOf } from "@/lib/system/files";
import { useSystemFiles } from "@/lib/system/use-system";

const NO_FILES: string[] = [];
const NO_SOURCES: PtcSource[] = [];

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
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const sources = useMemo(() => sampleSources(sample), [sample]);
  const loaded = usePtcFiles(sources);
  const system = useSystemFiles();

  useEffect(() => {
    if (!id || getSample(id)) return;
    let active = true;
    getUserProject(id).then((project) => {
      if (active) setUserProject(project ?? null);
    });
    return () => {
      active = false;
    };
  }, [id]);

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

  const files = sample ? sample.files : NO_FILES;
  const systemKeys = sample?.systemFiles ?? NO_FILES;
  const selected = picked ?? files[0] ?? null;
  const selectedKey = selected ? systemKeyOf(selected) : null;
  const selectedEntry = selectedKey ? system[selectedKey] : selected ? loaded[selected] : undefined;
  const selectedName = selectedKey ? `${selectedKey}.PTC` : selected;
  const downloadable = selectedEntry && !(selectedEntry instanceof Error) ? selectedEntry : undefined;
  const loadedFiles = files.flatMap((name) => {
    const entry = loaded[name];
    return entry && !(entry instanceof Error) ? [{ name, entry }] : [];
  });
  const projectReady = files.length > 0 && loadedFiles.length === files.length;

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader
        backHref="/"
        actions={
          <>
            <PlaceholderButton size="sm" variant="outline">
              Save
            </PlaceholderButton>
            <PlaceholderButton size="sm" variant="outline">
              Export
            </PlaceholderButton>
            <div className="flex">
              <SplitButton
                size="sm"
                variant="outline"
                disabled={!downloadable}
                menuDisabled={!projectReady}
                onClickAction={() => downloadSelected(downloadable, selectedName)}
                menu={
                  <DropdownMenuItem
                    className="whitespace-nowrap"
                    onClick={() => downloadProject(project.name, loadedFiles)}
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
        <h1 className="truncate font-semibold">{project.name}</h1>
        {project.kind === "user" && (
          <Button variant="ghost" size="icon-sm" aria-label="Rename project" onClick={() => setRenameOpen(true)}>
            <Pencil />
          </Button>
        )}
      </AppHeader>

      <FileBrowser
        names={files}
        systemKeys={systemKeys}
        loaded={loaded}
        system={system}
        selected={selected}
        onSelectAction={setPicked}
      />

      {project.kind === "user" && (
        <>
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
