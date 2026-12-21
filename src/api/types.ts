// Cermin struct Rust di `src-tauri/src/gitlab/models.rs`.
// Ubah keduanya bersamaan.

export interface User {
  id: number;
  username: string;
  name: string;
  avatarUrl: string | null;
  webUrl: string;
}

export interface MergeRequest {
  id: number;
  iid: number;
  projectId: number;
  title: string;
  description: string | null;
  state: string;
  draft: boolean;
  sourceBranch: string;
  targetBranch: string;
  author: User;
  webUrl: string;
  updatedAt: string;
  /** Hanya terisi di detail MR. */
  headPipeline: Pipeline | null;
}

export type MrScope = "assigned" | "reviewRequested" | "created";

export interface DiffFile {
  oldPath: string;
  newPath: string;
  diff: string;
  newFile: boolean;
  renamedFile: boolean;
  deletedFile: boolean;
}

export interface Discussion {
  id: string;
  notes: Note[];
}

export interface Note {
  id: number;
  body: string;
  author: User;
  createdAt: string;
  system: boolean;
  resolvable: boolean;
  resolved: boolean | null;
}

export interface Pipeline {
  id: number;
  projectId: number;
  status: string;
  gitRef: string;
  sha: string;
  webUrl: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Job {
  id: number;
  name: string;
  stage: string;
  status: string;
  /** Detik. `null` jika job belum selesai. */
  duration: number | null;
  webUrl: string;
}

export interface Issue {
  id: number;
  iid: number;
  projectId: number;
  title: string;
  description: string | null;
  state: string;
  labels: string[];
  dueDate: string | null;
  webUrl: string;
  updatedAt: string;
}

export interface MemoryUsage {
  rssBytes: number;
}
