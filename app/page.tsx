"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronDown, EllipsisVertical } from "lucide-react";
import { AppDialog } from "@/components/app-dialog";
import { CollapsibleSection } from "@/components/collapsible-section";
import { CreditList } from "@/components/credit-list";
import { ItemCard } from "@/components/item-card";
import { AppHeader } from "@/components/layout/app-header";
import { PlaceholderMenuItem } from "@/components/placeholder";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAX_PROJECT_NAME_LENGTH,
  communitySamples,
  programSamples,
  sampleCategoryLabels,
  systemSamples,
  type SampleProject,
  type UserProject,
} from "@/lib/projects";
import {
  createUserProject,
  deleteUserProject,
  listUserProjects,
  renameUserProject,
} from "@/lib/storage/projects";

const SAMPLE_PREVIEW_COUNT = 6;

function useUserProjects() {
  const [projects, setProjects] = useState<UserProject[] | null>(null);

  const refresh = useCallback(() => {
    listUserProjects().then(setProjects);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { projects, refresh };
}

function SampleSection({
  title,
  samples,
  renderCard,
}: {
  title: string;
  samples: SampleProject[];
  renderCard: (sample: SampleProject) => ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? samples : samples.slice(0, SAMPLE_PREVIEW_COUNT);

  return (
    <CollapsibleSection title={title} count={samples.length}>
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
  const { projects, refresh } = useUserProjects();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<UserProject | null>(null);
  const [deleting, setDeleting] = useState<UserProject | null>(null);
  const [creditsFor, setCreditsFor] = useState<SampleProject | null>(null);

  function sampleCard(sample: SampleProject) {
    return (
      <ItemCard
        key={sample.id}
        title={sample.name}
        description={`${sample.files.length} file · Read-only`}
        badge={sampleCategoryLabels[sample.category]}
        href={`/project?id=${sample.id}`}
        actions={
          sample.credits && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Sample options" />}
              >
                <EllipsisVertical />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setCreditsFor(sample)}>Credits</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <AppHeader
        actions={
          <div className="flex items-center gap-2">
            <Link href="/qr" className={buttonVariants({ variant: "outline" })}>
              QR tools
            </Link>
            <div className="flex">
              <Button className="rounded-r-none" onClick={() => setCreating(true)}>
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
                <DropdownMenuContent align="end">
                  <PlaceholderMenuItem>Import project</PlaceholderMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        }
      >
        <h1 className="truncate text-xl font-semibold">Petit Tools</h1>
      </AppHeader>

      <main className="flex-1 space-y-8 p-6">
        {projects && (
          <CollapsibleSection title="Your projects" count={projects.length}>
            {projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No projects yet.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <ItemCard
                    key={project.id}
                    title={project.name}
                    description={`0 files · Updated ${project.updatedAt.slice(0, 10)}`}
                    href={`/project?id=${project.id}`}
                    actions={
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Project options" />
                          }
                        >
                          <EllipsisVertical />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setRenaming(project)}>Rename</DropdownMenuItem>
                          <PlaceholderMenuItem>Export</PlaceholderMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(project)}>
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
                ))}
              </div>
            )}
          </CollapsibleSection>
        )}

        <SampleSection title="Samples" samples={programSamples} renderCard={sampleCard} />
        <SampleSection title="Community" samples={communitySamples} renderCard={sampleCard} />
        <SampleSection title="System" samples={systemSamples} renderCard={sampleCard} />
      </main>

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
        <div className="space-y-2">
          <Label htmlFor="project-name">Name</Label>
          <Input id="project-name" name="name" autoFocus maxLength={MAX_PROJECT_NAME_LENGTH} />
        </div>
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
        <div className="space-y-2">
          <Label htmlFor="project-name">Name</Label>
          <Input
            id="project-name"
            name="name"
            defaultValue={renaming?.name}
            autoFocus
            maxLength={MAX_PROJECT_NAME_LENGTH}
          />
        </div>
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
    </div>
  );
}
