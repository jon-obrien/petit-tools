import { useCallback, useEffect, useState } from "react";
import type { UserProject } from "@/lib/projects";
import { listUserProjects } from "@/lib/storage/projects";

export function useUserProjects() {
  const [projects, setProjects] = useState<UserProject[] | null>(null);

  const refresh = useCallback(() => {
    listUserProjects().then(setProjects);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { projects, refresh };
}
