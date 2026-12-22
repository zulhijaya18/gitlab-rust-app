// Pembungkus tipis untuk invoke(): satu fungsi bertipe per command Rust.
// Nama command sama dengan fungsi di `src-tauri/src/commands/`.

import { Channel, invoke } from "@tauri-apps/api/core";
import type {
  AgentActivity,
  AgentDraft,
  AiReview,
  Approvals,
  Commit,
  DiffFile,
  DiffLineRef,
  Discussion,
  DraftRequest,
  Issue,
  IssueScope,
  Job,
  MemoryUsage,
  MergeRequest,
  ModelCatalog,
  MrScope,
  MrSummary,
  Project,
  RepoFolder,
  Pipeline,
  User,
  ReviewRequest,
  SessionIssue,
} from "./types";

export const api = {
  // auth
  login: (baseUrl: string, token: string) => invoke<User>("login", { baseUrl, token }),
  restoreSession: () => invoke<User | null>("restore_session"),
  logout: () => invoke<void>("logout"),

  // merge requests
  listMergeRequests: (scope: MrScope, projectPath: string | null) =>
    invoke<MrSummary[]>("list_merge_requests", { scope, projectPath }),
  getMergeRequest: (projectId: number, iid: number) =>
    invoke<MergeRequest>("get_merge_request", { projectId, iid }),
  getMergeRequestDiffs: (projectId: number, iid: number) =>
    invoke<DiffFile[]>("get_merge_request_diffs", { projectId, iid }),
  getMergeRequestDiscussions: (projectId: number, iid: number) =>
    invoke<Discussion[]>("get_merge_request_discussions", { projectId, iid }),
  getMergeRequestApprovals: (projectId: number, iid: number) =>
    invoke<Approvals>("get_merge_request_approvals", { projectId, iid }),
  listMergeRequestCommits: (projectId: number, iid: number) =>
    invoke<Commit[]>("list_merge_request_commits", { projectId, iid }),
  listMergeRequestPipelines: (projectId: number, iid: number) =>
    invoke<Pipeline[]>("list_merge_request_pipelines", { projectId, iid }),
  mergeMergeRequest: (projectId: number, iid: number) => invoke<void>("merge_merge_request", { projectId, iid }),
  replyToDiscussion: (projectId: number, iid: number, discussionId: string, body: string) =>
    invoke<void>("reply_merge_request_discussion", { projectId, iid, discussionId, body }),
  resolveDiscussion: (projectId: number, iid: number, discussionId: string, resolved: boolean) =>
    invoke<void>("resolve_merge_request_discussion", { projectId, iid, discussionId, resolved }),
  approveMergeRequest: (projectId: number, iid: number) =>
    invoke<void>("approve_merge_request", { projectId, iid }),

  // pipelines
  listPipelines: (projectId: number) => invoke<Pipeline[]>("list_pipelines", { projectId }),
  listPipelineJobs: (projectId: number, pipelineId: number) =>
    invoke<Job[]>("list_pipeline_jobs", { projectId, pipelineId }),
  getJobLog: (projectId: number, jobId: number) => invoke<string>("get_job_log", { projectId, jobId }),
  retryJob: (projectId: number, jobId: number) => invoke<Job>("retry_job", { projectId, jobId }),

  // issues
  listIssues: (scope: IssueScope, projectId: number | null) =>
    invoke<Issue[]>("list_issues", { scope, projectId }),

  // projects
  listProjects: () => invoke<Project[]>("list_projects"),
  getIssue: (projectPath: string, iid: number) => invoke<Issue>("get_issue", { projectPath, iid }),
  listIssueRelatedMergeRequests: (projectId: number, iid: number) =>
    invoke<MergeRequest[]>("list_issue_related_merge_requests", { projectId, iid }),
  addIssueComment: (projectId: number, iid: number, body: string) =>
    invoke<void>("add_issue_comment", { projectId, iid, body }),
  closeIssue: (projectId: number, iid: number) => invoke<void>("close_issue", { projectId, iid }),
  moveIssue: (projectId: number, iid: number, add: string[], remove: string[], close: boolean) =>
    invoke<void>("move_issue", { projectId, iid, add, remove, close }),

  /** null jika tersimpan; isi terbaru jika sudah diubah orang lain (tidak disimpan). */
  updateIssueDescription: (projectId: number, iid: number, base: string, description: string) =>
    invoke<string | null>("update_issue_description", { projectId, iid, base, description }),

  // agent
  /** null jika Claude Code tidak terpasang. */
  listAgentModels: () => invoke<ModelCatalog | null>("list_agent_models"),
  /** null jika pemilih folder dibatalkan. */
  pickRepoFolder: (projectPath: string) => invoke<RepoFolder | null>("pick_repo_folder", { projectPath }),
  checkRepoFolder: (path: string, projectPath: string) =>
    invoke<RepoFolder>("check_repo_folder", { path, projectPath }),
  draftIssueDescription: (request: DraftRequest, handleActivity: (activity: AgentActivity) => void) => {
    const onActivity = new Channel<AgentActivity>();
    onActivity.onmessage = handleActivity;
    return invoke<AgentDraft>("draft_issue_description", { ...request, onActivity });
  },
  cancelAgent: (runId: string) => invoke<void>("cancel_agent", { runId }),
  /** Kirim komentar ke GitLab. Ditolak kalau MR sudah punya commit setelah `sha`. */
  commentReviewFinding: (projectId: number, iid: number, sha: string, body: string, line: DiffLineRef | null) =>
    invoke<void>("comment_review_finding", { projectId, iid, sha, body, line }),
  /** Hanya membaca MR; tidak ada yang dikirim ke GitLab. */
  reviewMergeRequest: (request: ReviewRequest, handleActivity: (activity: AgentActivity) => void) => {
    const onActivity = new Channel<AgentActivity>();
    onActivity.onmessage = handleActivity;
    return invoke<AiReview>("review_merge_request", { ...request, onActivity });
  },
  createIssueSession: (sessionId: string, folder: string, issue: SessionIssue) =>
    invoke<void>("create_issue_session", { sessionId, folder, issue }),
  /** false jika sesinya sudah tidak ada. */
  openIssueSession: (sessionId: string) => invoke<boolean>("open_issue_session", { sessionId }),

  // system
  memoryUsage: () => invoke<MemoryUsage>("memory_usage"),
};
