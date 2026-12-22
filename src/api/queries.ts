// Hook TanStack Query. Layar memakai hook ini, bukan `api` langsung.

import { useIsFetching, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelectedProject } from "../app/project";
import { clearIssueDrafts } from "../features/issues/issueDrafts";
import { clearMrReviews } from "../features/merge-requests/mrReviews";
import { clearScreenState } from "../lib/screenState";
import { api } from "./invoke";
import type { IssueScope, MrScope } from "./types";

export const queryKeys = {
  session: ["session"] as const,
  mergeRequests: (scope: MrScope, projectId: number | null) =>
    ["merge-requests", scope, projectId] as const,
  mergeRequest: (projectId: number, iid: number) => ["merge-request", projectId, iid] as const,
  mrDiffs: (projectId: number, iid: number) => ["merge-request", projectId, iid, "diffs"] as const,
  mrDiscussions: (projectId: number, iid: number) =>
    ["merge-request", projectId, iid, "discussions"] as const,
  pipelines: (projectId: number) => ["pipelines", projectId] as const,
  pipelineJobs: (projectId: number, pipelineId: number) =>
    ["pipelines", projectId, pipelineId, "jobs"] as const,
  jobLog: (projectId: number, jobId: number) => ["job-log", projectId, jobId] as const,
  issues: (scope: IssueScope, projectId: number | null) => ["issues", scope, projectId] as const,
  projects: ["projects"] as const,
  // Berawalan "issues" supaya ikut dimuat ulang saat status issue dipindah.
  issue: (projectPath: string, iid: number) => ["issues", "detail", projectPath, iid] as const,
  issueRelatedMrs: (projectId: number, iid: number) => ["issue", projectId, iid, "mrs"] as const,
  agentModels: ["agent-models"] as const,
  repoFolder: (path: string, projectPath: string) => ["repo-folder", path, projectPath] as const,
  memory: ["memory"] as const,
};

// ---- auth -----------------------------------------------------------------

export function useSession() {
  return useQuery({
    queryKey: queryKeys.session,
    queryFn: api.restoreSession,
    staleTime: Infinity,
    retry: false,
  });
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ baseUrl, token }: { baseUrl: string; token: string }) => api.login(baseUrl, token),
    onSuccess: (user) => client.setQueryData(queryKeys.session, user),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      // Set session ke null dulu supaya App langsung pindah ke LoginScreen.
      // Jangan clear() seluruh cache: query `session` ikut terhapus dan
      // useSession tetap memegang query lama, jadi layar tidak berubah.
      client.setQueryData(queryKeys.session, null);
      clearScreenState();
      clearIssueDrafts();
      clearMrReviews();
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== queryKeys.session[0] });
    },
  });
}

// ---- merge requests -------------------------------------------------------

/** Interval polling daftar MR, juga ditampilkan di header layar. */
export const MR_REFRESH_MS = 60_000;

/** MR untuk tab `scope`, hanya di project aktif jika ada. */
export function useMergeRequests(scope: MrScope) {
  const { project } = useSelectedProject();
  return useQuery({
    queryKey: queryKeys.mergeRequests(scope, project?.id ?? null),
    queryFn: () => api.listMergeRequests(scope, project?.pathWithNamespace ?? null),
    refetchInterval: MR_REFRESH_MS,
  });
}

export function useMergeRequest(projectId: number, iid: number) {
  return useQuery({
    queryKey: queryKeys.mergeRequest(projectId, iid),
    queryFn: () => api.getMergeRequest(projectId, iid),
  });
}

export function useMergeRequestDiffs(projectId: number, iid: number) {
  return useQuery({
    queryKey: queryKeys.mrDiffs(projectId, iid),
    queryFn: () => api.getMergeRequestDiffs(projectId, iid),
  });
}

export function useMergeRequestDiscussions(projectId: number, iid: number) {
  return useQuery({
    queryKey: queryKeys.mrDiscussions(projectId, iid),
    queryFn: () => api.getMergeRequestDiscussions(projectId, iid),
  });
}

export function useApproveMergeRequest(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.approveMergeRequest(projectId, iid),
    onSuccess: () => {
      // Prefix ini juga mencakup approvals, diff, dan diskusi MR.
      client.invalidateQueries({ queryKey: queryKeys.mergeRequest(projectId, iid) });
      client.invalidateQueries({ queryKey: ["merge-requests"] });
    },
  });
}

export function useMergeRequestApprovals(projectId: number, iid: number) {
  return useQuery({
    queryKey: [...queryKeys.mergeRequest(projectId, iid), "approvals"],
    queryFn: () => api.getMergeRequestApprovals(projectId, iid),
  });
}

export function useMergeRequestCommits(projectId: number, iid: number) {
  return useQuery({
    queryKey: [...queryKeys.mergeRequest(projectId, iid), "commits"],
    queryFn: () => api.listMergeRequestCommits(projectId, iid),
  });
}

export function useMergeRequestPipelines(projectId: number, iid: number) {
  return useQuery({
    queryKey: [...queryKeys.mergeRequest(projectId, iid), "pipelines"],
    queryFn: () => api.listMergeRequestPipelines(projectId, iid),
  });
}

export function useMergeMergeRequest(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.mergeMergeRequest(projectId, iid),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: queryKeys.mergeRequest(projectId, iid) });
      client.invalidateQueries({ queryKey: ["merge-requests"] });
    },
  });
}

export function useReplyToDiscussion(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ discussionId, body }: { discussionId: string; body: string }) =>
      api.replyToDiscussion(projectId, iid, discussionId, body),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.mrDiscussions(projectId, iid) }),
  });
}

export function useResolveDiscussion(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ discussionId, resolved }: { discussionId: string; resolved: boolean }) =>
      api.resolveDiscussion(projectId, iid, discussionId, resolved),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.mrDiscussions(projectId, iid) }),
  });
}

// ---- pipelines ------------------------------------------------------------

export function usePipelines(projectId: number | null) {
  return useQuery({
    queryKey: queryKeys.pipelines(projectId ?? 0),
    queryFn: () => api.listPipelines(projectId!),
    enabled: projectId !== null,
    refetchInterval: 30_000,
  });
}

export function usePipelineJobs(projectId: number, pipelineId: number | null) {
  return useQuery({
    queryKey: queryKeys.pipelineJobs(projectId, pipelineId ?? 0),
    queryFn: () => api.listPipelineJobs(projectId, pipelineId!),
    enabled: pipelineId !== null,
  });
}

/** Muat ulang semua data satu MR: detail, diff, thread, approval, commit, pipeline, dan job. */
export function useRefreshMergeRequest(projectId: number, iid: number, pipelineId: number | null) {
  const client = useQueryClient();
  const mrKey = queryKeys.mergeRequest(projectId, iid);
  const jobsKey = queryKeys.pipelineJobs(projectId, pipelineId ?? 0);
  const fetching = useIsFetching({ queryKey: mrKey }) + useIsFetching({ queryKey: jobsKey });

  function refresh() {
    client.invalidateQueries({ queryKey: mrKey });
    client.invalidateQueries({ queryKey: jobsKey });
  }
  return { refresh, isRefreshing: fetching > 0 };
}

export function useJobLog(projectId: number, jobId: number) {
  return useQuery({
    queryKey: queryKeys.jobLog(projectId, jobId),
    queryFn: () => api.getJobLog(projectId, jobId),
  });
}

export function useRetryJob(projectId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (jobId: number) => api.retryJob(projectId, jobId),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.pipelines(projectId) }),
  });
}

// ---- issues ---------------------------------------------------------------

/** Interval polling daftar issue, juga ditampilkan di header layar. */
export const ISSUES_REFRESH_MS = 60_000;

/** Issue untuk tab `scope`, hanya di project aktif jika ada. */
export function useIssues(scope: IssueScope) {
  const { project } = useSelectedProject();
  return useQuery({
    queryKey: queryKeys.issues(scope, project?.id ?? null),
    queryFn: () => api.listIssues(scope, project?.id ?? null),
    refetchInterval: ISSUES_REFRESH_MS,
  });
}

/** Satu issue, dibuka dari referensi "#123". */
export function useIssue(projectPath: string, iid: number) {
  return useQuery({
    queryKey: queryKeys.issue(projectPath, iid),
    queryFn: () => api.getIssue(projectPath, iid),
    // Nomor yang tidak ada langsung tampil sebagai error, tanpa dicoba ulang.
    retry: false,
  });
}

export function useIssueRelatedMergeRequests(projectId: number, iid: number) {
  return useQuery({
    queryKey: queryKeys.issueRelatedMrs(projectId, iid),
    queryFn: () => api.listIssueRelatedMergeRequests(projectId, iid),
  });
}

export function useAddIssueComment(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.addIssueComment(projectId, iid, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ["issues"] }),
  });
}

export function useCloseIssue(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.closeIssue(projectId, iid),
    onSuccess: () => client.invalidateQueries({ queryKey: ["issues"] }),
  });
}

export function useMoveIssue(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (move: { add: string[]; remove: string[]; close: boolean }) =>
      api.moveIssue(projectId, iid, move.add, move.remove, move.close),
    onSuccess: () => client.invalidateQueries({ queryKey: ["issues"] }),
  });
}

/** Simpan deskripsi baru. Hasilnya isi terbaru di GitLab jika terjadi konflik. */
export function useUpdateIssueDescription(projectId: number, iid: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ base, description }: { base: string; description: string }) =>
      api.updateIssueDescription(projectId, iid, base, description),
    // Tunggu daftar dimuat ulang supaya deskripsi lama tidak sempat tampil.
    onSuccess: () => client.invalidateQueries({ queryKey: ["issues"] }),
  });
}

// ---- projects -------------------------------------------------------------

/** Project berbintang. Bintang diatur di GitLab, jadi cukup dimuat ulang tiap 5 menit. */
export function useProjects() {
  return useQuery({
    queryKey: queryKeys.projects,
    queryFn: api.listProjects,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

// ---- agent ----------------------------------------------------------------

/** Model Claude Code. Dibaca ulang tiap 5 menit kalau panelnya dibuka lagi. */
export function useAgentModels() {
  return useQuery({ queryKey: queryKeys.agentModels, queryFn: api.listAgentModels, staleTime: 5 * 60_000 });
}

/** Keadaan folder clone sekarang. Branch bisa berganti di luar app, jadi selalu dibaca ulang. */
export function useRepoFolder(path: string | undefined, projectPath: string) {
  return useQuery({
    queryKey: queryKeys.repoFolder(path ?? "", projectPath),
    queryFn: () => api.checkRepoFolder(path ?? "", projectPath),
    enabled: path !== undefined,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: false,
  });
}

// ---- system ---------------------------------------------------------------

export function useMemoryUsage() {
  return useQuery({
    queryKey: queryKeys.memory,
    queryFn: api.memoryUsage,
    refetchInterval: 5_000,
  });
}
