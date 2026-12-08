import manifest from "@/lib/samples-manifest.json";

export type UserProject = {
  id: string;
  name: string;
  kind: "user";
  createdAt: string;
  updatedAt: string;
};

export type SampleCategory = "sample" | "game" | "editor";

export type SampleProject = {
  id: string;
  name: string;
  kind: "sample";
  category: SampleCategory;
  files: string[];
};

export type Project = UserProject | SampleProject;

export const sampleCategoryLabels: Record<SampleCategory, string> = {
  sample: "Sample",
  game: "Game",
  editor: "Editor",
};

const editorNames = new Set(["CHRED", "DRWED", "GRPED", "SCRED"]);
const categoryOrder: SampleCategory[] = ["sample", "game", "editor"];

function categoryOf(name: string): SampleCategory {
  if (editorNames.has(name)) return "editor";
  if (name.startsWith("GAME")) return "game";
  return "sample";
}

export const samples: SampleProject[] = manifest.programs
  .map((program) => ({
    id: `sample-${program.name}`,
    name: program.name,
    kind: "sample" as const,
    category: categoryOf(program.name),
    files: [`${program.name}.PRG`],
  }))
  .sort(
    (a, b) =>
      categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category) ||
      a.name.localeCompare(b.name, undefined, { numeric: true }),
  );

export function getSample(id: string) {
  return samples.find((sample) => sample.id === id);
}
