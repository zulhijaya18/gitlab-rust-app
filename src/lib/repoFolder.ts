// Folder clone lokal per project GitLab, diingat di komputer ini.
// Dipasang dari dropdown project di sidebar, dipakai panel "Edit with AI".

import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { api } from "../api/invoke";
import { queryKeys } from "../api/queries";

const KEY = "glab-rust.repoFolders";

/** Memasang folder berarti mengizinkan agent membacanya. */
export interface SavedFolder {
  path: string;
}

/** Kuncinya URL web project, supaya project di GitLab berbeda tidak tertukar. */
type Folders = Record<string, SavedFolder>;

function load(): Folders {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

let folders = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Simpan folder untuk satu project, atau lupakan kalau `folder` null. */
export function saveFolder(projectUrl: string, folder: SavedFolder | null) {
  const { [projectUrl]: _previous, ...rest } = folders;
  folders = folder ? { ...rest, [projectUrl]: folder } : rest;
  localStorage.setItem(KEY, JSON.stringify(folders));
  listeners.forEach((notify) => notify());
}

export function useSavedFolders(): Folders {
  return useSyncExternalStore(subscribe, () => folders);
}

/** Buka pemilih folder untuk sebuah project lalu simpan hasilnya. */
export function usePickFolder() {
  const client = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  /** Mengembalikan folder terpilih, atau null kalau dibatalkan atau ditolak. */
  async function pick(projectUrl: string, projectPath: string, onError: (error: string) => void = setError) {
    setError(null);
    try {
      const picked = await api.pickRepoFolder(projectPath);
      if (!picked) return null;
      client.setQueryData(queryKeys.repoFolder(picked.path, projectPath), picked);
      saveFolder(projectUrl, { path: picked.path });
      return picked;
    } catch (e) {
      onError(String(e));
      return null;
    }
  }

  return { pick, error };
}
