"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil } from "lucide-react";
import { AppDialog } from "@/components/app-dialog";
import { AppHeader } from "@/components/layout/app-header";
import { FileSidebar } from "@/components/layout/file-sidebar";
import { PlaceholderButton } from "@/components/placeholder";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { getSample, type Project, type UserProject } from "@/lib/projects";
import { deleteUserProject, getUserProject, renameUserProject } from "@/lib/storage/projects";

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectWorkspace />
    </Suspense>
  );
}

function ProjectWorkspace() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const sample = id ? getSample(id) : undefined;
  const [userProject, setUserProject] = useState<UserProject | null | undefined>(undefined);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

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

  const files = project.kind === "sample" ? project.files : [];

  return (
    <div className="flex flex-1 flex-col">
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
        {project.kind === "sample" ? (
          <PlaceholderButton
            variant="ghost"
            size="icon-sm"
            aria-label="Rename project"
            reason="Sample programs can't be renamed"
          >
            <Pencil />
          </PlaceholderButton>
        ) : (
          <Button variant="ghost" size="icon-sm" aria-label="Rename project" onClick={() => setRenameOpen(true)}>
            <Pencil />
          </Button>
        )}
      </AppHeader>

      <div className="flex min-h-0 flex-1">
        <FileSidebar files={files} />

        <section className="flex flex-1 p-6">
          <div className="flex w-full items-center justify-center border border-dashed text-sm text-muted-foreground">
            Viewer and editor will appear here
          </div>
        </section>
      </div>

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
                maxLength={64}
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
