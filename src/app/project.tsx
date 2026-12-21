import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Project } from "../api/types";

/** Project aktif di dropdown sidebar. `null` = All projects. */
interface ProjectState {
  project: Project | null;
  setProject: (project: Project | null) => void;
}

const STORAGE_KEY = "selectedProject";

const ProjectContext = createContext<ProjectState | null>(null);

/** Simpan pilihan di localStorage supaya tetap terpilih saat app dibuka lagi. */
export function ProjectProvider({ children }: { children: ReactNode }) {
  const [project, setProjectState] = useState<Project | null>(load);

  const setProject = useCallback((next: Project | null) => {
    setProjectState(next);
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  }, []);

  return <ProjectContext.Provider value={{ project, setProject }}>{children}</ProjectContext.Provider>;
}

export function useSelectedProject(): ProjectState {
  const state = useContext(ProjectContext);
  if (!state) throw new Error("useSelectedProject harus dipakai di dalam ProjectProvider");
  return state;
}

function load(): Project | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Project) : null;
  } catch {
    return null;
  }
}
