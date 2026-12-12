import { assetUrl } from "@/lib/base-path";
import manifest from "@/lib/samples-manifest.json";

export const MAX_PROJECT_NAME_LENGTH = 64;

export type UserProject = {
  id: string;
  name: string;
  kind: "user";
  createdAt: string;
  updatedAt: string;
};

export type SampleCategory = "sample" | "game" | "editor" | "system" | "community";

export type SampleCredit = {
  name: string;
  roles: string[];
};

export type SampleProject = {
  id: string;
  name: string;
  kind: "sample";
  category: SampleCategory;
  folder: string;
  files: string[];
  systemFiles?: string[];
  credits?: SampleCredit[];
};

export type Project = UserProject | SampleProject;

export const sampleCategoryLabels: Record<SampleCategory, string> = {
  sample: "Sample",
  game: "Game",
  editor: "Editor",
  system: "System",
  community: "Community",
};

type ManifestProject = Omit<SampleProject, "id" | "kind">;

export const samples: SampleProject[] = (manifest.projects as ManifestProject[]).map((project) => ({
  ...project,
  id: `sample-${project.name}`,
  kind: "sample",
}));

export const programSamples = samples.filter((sample) => sample.category === "sample" || sample.category === "game");

export const communitySamples = samples.filter((sample) => sample.category === "community");

export const systemSamples = samples.filter((sample) => sample.category === "system" || sample.category === "editor");

// Every bundled program's PRG file. Each one can be copied as a template for a new PRG file.
export const PROGRAM_TEMPLATE_SOURCES = samples.flatMap((sample) =>
  sample.files
    .filter((file) => file.toUpperCase().endsWith(".PRG"))
    .map((file) => ({ key: file.replace(/\.PRG$/i, ""), url: assetUrl(`/assets/${sample.folder}/${file}`) })),
);

export function getSample(id: string) {
  return samples.find((sample) => sample.id === id);
}
