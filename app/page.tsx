"use client";

import { NameField } from "@/components/name-field";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  Download,
  FolderOpen,
  FolderPlus,
  Info,
  Pencil,
  Plus,
  QrCode,
  SquareCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { AppDialog } from "@/components/app-dialog";
import { CollapsibleSection } from "@/components/collapsible-section";
import { CreditList } from "@/components/credit-list";
import { ItemCard } from "@/components/item-card";
import { ContextMenu, OptionsMenu, type OptionItem } from "@/components/options-menu";
import { AppHeader } from "@/components/layout/app-header";
import { ImportDialog } from "@/components/import-dialog";
import { ExportDialog, type ExportFile } from "@/components/export-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { projectExportFiles } from "@/lib/export-files";
import {
  MAX_PROJECT_NAME_LENGTH,
  communitySamples,
  programSamples,
  sampleCategoryLabels,
  systemSamples,
  type Project,
  type SampleProject,
  type UserProject,
} from "@/lib/projects";
import { parsePtc } from "@/lib/ptc/file";
import {
  availableProjectName,
  countUserFiles,
  createUserProject,
  createUserProjectWithFiles,
  deleteUserProject,
  deleteUserProjects,
  flushPendingSaves,
  listUserProjects,
  renameUserProject,
} from "@/lib/storage/projects";

const SAMPLE_PREVIEW_COUNT = 6;

function useUserProjects() {
  const [projects, setProjects] = useState<UserProject[] | null>(null);
  const [fileCounts, setFileCounts] = useState<Record<string, number>>({});

  const refresh = useCallback(() => {
    listUserProjects().then(async (list) => {
      setProjects(list);
      const counts = await Promise.all(list.map(async (project) => [project.id, await countUserFiles(project.id)]));
      setFileCounts(Object.fromEntries(counts));
    });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { projects, fileCounts, refresh };
}

function fileCountLabel(count: number) {
  return count === 1 ? "1 file" : `${count} files`;
}

function SampleSection({
  title,
  samples,
  renderCard,
  defaultOpen,
  storageKey,
}: {
  title: string;
  samples: SampleProject[];
  renderCard: (sample: SampleProject) => ReactNode;
  defaultOpen?: boolean;
  storageKey: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? samples : samples.slice(0, SAMPLE_PREVIEW_COUNT);

  return (
    <CollapsibleSection title={title} count={samples.length} defaultOpen={defaultOpen} storageKey={storageKey}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map(renderCard)}</div>
        {samples.length > SAMPLE_PREVIEW_COUNT && (
          <Button variant="outline" size="sm" onClick={() => setShowAll((show) => !show)}>
            {showAll ? "Show fewer" : `Show all ${samples.length}`}
          </Button>
        )}
      </div>
    </CollapsibleSection>
  );
}

export default function ProjectsPage() {
  const router = useRouter();
  const { projects, fileCounts, refresh } = useUserProjects();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<UserProject | null>(null);
  const [deleting, setDeleting] = useState<UserProject | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [creditsFor, setCreditsFor] = useState<SampleProject | null>(null);
  const [exportProject, setExportProject] = useState<Project | null>(null);
  const [exportFiles, setExportFiles] = useState<ExportFile[]>([]);
  const [exportSession, setExportSession] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importSession, setImportSession] = useState(0);
  const [copyingFrom, setCopyingFrom] = useState<Project | null>(null);
  const [copyName, setCopyName] = useState("");

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function startSelecting(id?: string) {
    setSelecting(true);
    setSelectedIds(new Set(id ? [id] : []));
  }

  function stopSelecting() {
    setSelecting(false);
    setSelectedIds(new Set());
  }

  async function openExport(project: Project) {
    await flushPendingSaves();
    const files = await projectExportFiles(project);
    setExportFiles(files);
    setExportSession((session) => session + 1);
    setExportProject(project);
  }

  async function openCreateFrom(project: Project) {
    setCopyName(await availableProjectName(`${project.name} copy`));
    setCopyingFrom(project);
  }

  function projectMenuItems(project: UserProject): OptionItem[] {
    return [
      { label: "Open", icon: <FolderOpen />, onSelectAction: () => router.push(`/project?id=${project.id}`) },
      { label: "Select", icon: <SquareCheck />, onSelectAction: () => startSelecting(project.id) },
      { label: "Rename", icon: <Pencil />, onSelectAction: () => setRenaming(project) },
      { label: "Export", icon: <Download />, onSelectAction: () => void openExport(project) },
      { label: "Copy to new project", icon: <FolderPlus />, onSelectAction: () => void openCreateFrom(project) },
      {
        label: "Delete",
        icon: <Trash2 />,
        destructive: true,
        separatorBefore: true,
        onSelectAction: () => setDeleting(project),
      },
    ];
  }

  function sampleMenuItems(sample: SampleProject): (OptionItem | false | undefined)[] {
    return [
      { label: "Open", icon: <FolderOpen />, onSelectAction: () => router.push(`/project?id=${sample.id}`) },
      { label: "Export", icon: <Download />, onSelectAction: () => void openExport(sample) },
      { label: "Copy to new project", icon: <FolderPlus />, onSelectAction: () => void openCreateFrom(sample) },
      sample.credits && { label: "Credits", icon: <Info />, onSelectAction: () => setCreditsFor(sample) },
    ];
  }

  function sampleCard(sample: SampleProject) {
    return (
      <ContextMenu key={sample.id} items={sampleMenuItems(sample)}>
        <ItemCard
          title={sample.name}
          description={`${fileCountLabel(sample.files.length + (sample.systemFiles?.length ?? 0))} · Read-only`}
          badge={sampleCategoryLabels[sample.category]}
          href={`/project?id=${sample.id}`}
          actions={
            <OptionsMenu label={sample.name} size="icon-sm" className="ml-auto" items={sampleMenuItems(sample)} />
          }
        />
      </ContextMenu>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <AppHeader
        actions={
          <div className="flex items-center gap-2">
            <Link href="/qr" className={buttonVariants({ variant: "outline" })}>
              <QrCode />
              QR tools
            </Link>
            <div className="flex">
              <Button className="rounded-r-none" onClick={() => setCreating(true)}>
                <Plus />
                New project
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      size="icon"
                      className="rounded-l-none border-l border-primary-foreground/20"
                      aria-label="More new project options"
                    />
                  }
                >
                  <ChevronDown />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-max">
                  <DropdownMenuItem
                    onClick={() => {
                      setImportSession((session) => session + 1);
                      setImportOpen(true);
                    }}
                  >
                    <Upload />
                    Import project
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        }
      >
        <h1 className="truncate text-xl font-semibold">Petit Tools</h1>
      </AppHeader>

      <main className="flex-1 space-y-8 p-6">
        <CollapsibleSection
          title="Your projects"
          count={projects?.length}
          storageKey="petit-tools:section:projects"
          action={
            projects && projects.length > 0 && !selecting ? (
              <Button variant="outline" size="sm" onClick={() => startSelecting()}>
                Select
              </Button>
            ) : undefined
          }
        >
          {!projects ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <div className="space-y-4">
              {selecting && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto text-sm text-muted-foreground">{selectedIds.size} selected</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.size === projects.length ? new Set() : new Set(projects.map((p) => p.id)),
                      )
                    }
                  >
                    {selectedIds.size === projects.length ? "Clear selection" : "Select all"}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={selectedIds.size === 0}
                    onClick={() => setDeletingSelected(true)}
                  >
                    Delete selected
                  </Button>
                  <Button variant="outline" size="sm" onClick={stopSelecting}>
                    Done
                  </Button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) =>
                  selecting ? (
                    <ItemCard
                      key={project.id}
                      title={project.name}
                      description={`${fileCountLabel(fileCounts[project.id] ?? 0)} · Updated ${project.updatedAt.slice(0, 10)}`}
                      selection={{
                        checked: selectedIds.has(project.id),
                        onToggleAction: () => toggleSelected(project.id),
                      }}
                    />
                  ) : (
                    <ContextMenu key={project.id} items={projectMenuItems(project)}>
                      <ItemCard
                        title={project.name}
                        description={`${fileCountLabel(fileCounts[project.id] ?? 0)} · Updated ${project.updatedAt.slice(0, 10)}`}
                        href={`/project?id=${project.id}`}
                        actions={
                          <OptionsMenu
                            label={project.name}
                            size="icon-sm"
                            className="ml-auto"
                            items={projectMenuItems(project)}
                          />
                        }
                      />
                    </ContextMenu>
                  ),
                )}
              </div>
            </div>
          )}
        </CollapsibleSection>

        <SampleSection
          title="Community"
          samples={communitySamples}
          renderCard={sampleCard}
          storageKey="petit-tools:section:community"
        />
        <SampleSection
          title="Samples"
          samples={programSamples}
          renderCard={sampleCard}
          defaultOpen={false}
          storageKey="petit-tools:section:samples"
        />
        <SampleSection
          title="System"
          samples={systemSamples}
          renderCard={sampleCard}
          defaultOpen={false}
          storageKey="petit-tools:section:system"
        />
      </main>

      <ImportDialog
        key={`import-${importSession}`}
        open={importOpen}
        onOpenChangeAction={setImportOpen}
        target={{ kind: "new" }}
        onImportedAction={() => refresh()}
      />

      <ExportDialog
        key={`export-${exportSession}`}
        open={exportProject !== null}
        onOpenChangeAction={(open) => {
          if (!open) setExportProject(null);
        }}
        projectName={exportProject?.name ?? ""}
        files={exportFiles}
      />

      <AppDialog
        open={creditsFor !== null}
        onOpenChangeAction={(open) => {
          if (!open) setCreditsFor(null);
        }}
        title="Credits"
        description={`Creators of ${creditsFor?.name ?? ""}.`}
      >
        <CreditList credits={creditsFor?.credits ?? []} />
      </AppDialog>

      <AppDialog
        open={creating}
        onOpenChangeAction={setCreating}
        title="New project"
        description="Projects are stored in this browser only."
        confirmLabel="Create"
        onConfirmAction={async (data) => {
          await createUserProject(String(data.get("name") ?? ""));
          refresh();
        }}
      >
        <NameField id="project-name" autoFocus maxLength={MAX_PROJECT_NAME_LENGTH} />
      </AppDialog>

      <AppDialog
        open={copyingFrom !== null}
        onOpenChangeAction={(open) => {
          if (!open) setCopyingFrom(null);
        }}
        title="Copy to new project"
        description={`Copies every file from "${copyingFrom?.name ?? ""}" into a new project.`}
        confirmLabel="Create"
        onConfirmAction={async (data) => {
          if (!copyingFrom) return;
          const name = String(data.get("name") ?? "").trim();
          const files = await projectExportFiles(copyingFrom);
          const imported = files.map((file) => {
            const ptc = parsePtc(file.bytes);
            return { name: ptc.name, type: ptc.type, data: ptc.data, replace: false };
          });
          await createUserProjectWithFiles(name, imported);
          refresh();
        }}
      >
        <NameField
          key={copyName}
          id="copy-project-name"
          defaultValue={copyName}
          autoFocus
          maxLength={MAX_PROJECT_NAME_LENGTH}
        />
      </AppDialog>

      <AppDialog
        open={renaming !== null}
        onOpenChangeAction={(open) => {
          if (!open) setRenaming(null);
        }}
        title="Rename project"
        description="The new name is saved in this browser."
        confirmLabel="Save"
        onConfirmAction={async (data) => {
          if (!renaming) return;
          const name = String(data.get("name") ?? "").trim();
          if (name === renaming.name) return;
          await renameUserProject(renaming.id, name);
          refresh();
        }}
      >
        <NameField id="project-name" defaultValue={renaming?.name} autoFocus maxLength={MAX_PROJECT_NAME_LENGTH} />
      </AppDialog>

      <AppDialog
        open={deleting !== null}
        onOpenChangeAction={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete project?"
        description={`"${deleting?.name ?? ""}" will be removed from this browser. This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirmAction={async () => {
          if (!deleting) return;
          await deleteUserProject(deleting.id);
          refresh();
        }}
      />

      <AppDialog
        open={deletingSelected}
        onOpenChangeAction={setDeletingSelected}
        title={`Delete ${selectedIds.size} ${selectedIds.size === 1 ? "project" : "projects"}?`}
        description="The selected projects will be removed from this browser. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirmAction={async () => {
          await deleteUserProjects([...selectedIds]);
          stopSelecting();
          refresh();
        }}
      />
    </div>
  );
}
