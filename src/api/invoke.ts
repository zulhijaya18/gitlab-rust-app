// Pembungkus tipis untuk invoke(): satu fungsi bertipe per command Rust.
// Nama command sama dengan fungsi di `src-tauri/src/commands/`.

import { invoke } from "@tauri-apps/api/core";
import type {
  DiffFile,
  Discussion,
  Issue,
  Job,
  MemoryUsage,
  MergeRequest,
  MrScope,
  Pipeline,
  User,
} from "./types";

export const api = {
  // auth
  login: (baseUrl: string, token: string) => invoke<User>("login", { baseUrl, token }),
  restoreSession: () => invoke<User | null>("restore_session"),
  logout: () => invoke<void>("logout"),

  // merge requests
  listMergeRequests: (scope: MrScope) => invoke<MergeRequest[]>("list_merge_requests", { scope }),
  getMergeRequest: (projectId: number, iid: number) =>
    invoke<MergeRequest>("get_merge_request", { projectId, iid }),
  getMergeRequestDiffs: (projectId: number, iid: number) =>
    invoke<DiffFile[]>("get_merge_request_diffs", { projectId, iid }),
  getMergeRequestDiscussions: (projectId: number, iid: number) =>
    invoke<Discussion[]>("get_merge_request_discussions", { projectId, iid }),
  approveMergeRequest: (projectId: number, iid: number) =>
    invoke<void>("approve_merge_request", { projectId, iid }),

  // pipelines
  listPipelines: (projectId: number) => invoke<Pipeline[]>("list_pipelines", { projectId }),
  listPipelineJobs: (projectId: number, pipelineId: number) =>
    invoke<Job[]>("list_pipeline_jobs", { projectId, pipelineId }),
  getJobLog: (projectId: number, jobId: number) => invoke<string>("get_job_log", { projectId, jobId }),
  retryJob: (projectId: number, jobId: number) => invoke<Job>("retry_job", { projectId, jobId }),

  // issues
  listIssues: () => invoke<Issue[]>("list_issues"),

  // system
  memoryUsage: () => invoke<MemoryUsage>("memory_usage"),
};
