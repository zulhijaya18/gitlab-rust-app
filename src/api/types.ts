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
  createdAt: string | null;
  updatedAt: string;
  reviewers: User[];
  userNotesCount: number;
  // Field di bawah hanya terisi di detail MR.
  headPipeline: Pipeline | null;
  hasConflicts: boolean;
  /** mis. "mergeable", "not_approved", "conflict", "ci_must_pass". */
  detailedMergeStatus: string | null;
}

/** `approvalsRequired`/`approvalsLeft` hanya ada di GitLab berbayar. */
export interface Approvals {
  approvedBy: User[];
  approvalsRequired: number | null;
  approvalsLeft: number | null;
}

export interface Commit {
  id: string;
  shortId: string;
  title: string;
  authorName: string;
  createdAt: string;
  webUrl: string;
}

export type MrScope = "assigned" | "reviewRequested" | "created" | "merged" | "all";

/** Baris daftar MR. Cermin `MergeRequestSummary` di `src-tauri/src/gitlab/graphql.rs`. */
export interface MrSummary {
  id: number;
  iid: number;
  projectId: number;
  /** mis. "platform/web-app" */
  projectPath: string;
  projectUrl: string;
  title: string;
  description: string | null;
  draft: boolean;
  state: string;
  sourceBranch: string;
  targetBranch: string;
  webUrl: string;
  createdAt: string;
  updatedAt: string;
  author: Person | null;
  userNotesCount: number;
  /** Status huruf kecil: "success", "running", "failed", … */
  pipeline: { id: number; status: string } | null;
  reviewers: (Person & { approved: boolean })[];
  /** Jumlah user yang sudah approve. */
  approvals: number;
  changes: { additions: number; deletions: number; fileCount: number } | null;
}

export interface Person {
  name: string;
  username: string;
  avatarUrl?: string | null;
}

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
  individualNote: boolean;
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
  /** Ada jika komentar menempel di baris diff. */
  position: NotePosition | null;
}

export interface NotePosition {
  oldPath: string | null;
  newPath: string | null;
  oldLine: number | null;
  newLine: number | null;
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

export interface AgentModel {
  id: string;
  name: string;
}

/** Model Claude Code yang terpasang di komputer ini. */
export interface ModelCatalog {
  /** Dipakai kalau pengguna tidak memilih model. null jika tidak diketahui. */
  defaultModel: AgentModel | null;
  models: AgentModel[];
}

/** Folder clone lokal yang sudah diperiksa. */
export interface RepoFolder {
  path: string;
  /** Kosong kalau HEAD tidak berada di branch. */
  branch: string;
  matchesProject: boolean;
}

/** Yang sedang dilakukan agent: membaca file atau mencari pola. */
export type AgentActivity = { read: string } | { search: string };

export interface AgentDraft {
  description: string;
  /** File yang dibaca, relatif terhadap folder repo. */
  files: string[];
  /** Hal yang tidak bisa dipastikan dari kode. */
  unverified: string[];
}

/** Bahan yang dikirim ke Claude Code untuk membuat draf deskripsi. */
export interface DraftInput {
  title: string;
  labels: string[];
  description: string;
  /** Draf sebelumnya, untuk revisi. */
  draft?: string;
  instruction: string;
}

/** Issue yang dikirim ke sesi kerja Claude Code. */
export interface SessionIssue {
  /** mis. "platform/web-app#12" */
  reference: string;
  title: string;
  url: string;
  labels: string[];
  description: string;
}

export interface DraftRequest {
  runId: string;
  /** null berarti model default Claude Code. */
  model: string | null;
  input: DraftInput;
  /** Folder yang boleh dibaca agent, atau null. */
  folder: string | null;
}

export interface Issue {
  id: number;
  iid: number;
  projectId: number;
  title: string;
  description: string | null;
  state: string;
  labels: Label[];
  assignees: User[];
  milestone: { title: string } | null;
  /** "YYYY-MM-DD" */
  dueDate: string | null;
  userNotesCount: number;
  /** `full` mis. "platform/web-app#214". */
  references: { full: string };
  webUrl: string;
  createdAt: string;
  updatedAt: string;
}

export type IssueScope = "assigned" | "created" | "closed" | "needToDo";

export interface Label {
  name: string;
  /** Warna hex dari GitLab. */
  color: string;
}

export interface MemoryUsage {
  rssBytes: number;
}

/** Project berbintang. Cermin `Project` di `src-tauri/src/gitlab/models.rs`. */
export interface Project {
  id: number;
  name: string;
  /** mis. "platform/web-app" */
  pathWithNamespace: string;
  avatarUrl: string | null;
  webUrl: string;
}
