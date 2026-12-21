// Hook TanStack Query. Layar memakai hook ini, bukan `api` langsung.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./invoke";
import type { MrScope } from "./types";

export const queryKeys = {
  session: ["session"] as const,
  mergeRequests: (scope: MrScope) => ["merge-requests", scope] as const,
  mergeRequest: (projectId: number, iid: number) => ["merge-request", projectId, iid] as const,
  mrDiffs: (projectId: number, iid: number) => ["merge-request", projectId, iid, "diffs"] as const,
  mrDiscussions: (projectId: number, iid: number) =>
    ["merge-request", projectId, iid, "discussions"] as const,
  pipelines: (projectId: number) => ["pipelines", projectId] as const,
  pipelineJobs: (projectId: number, pipelineId: number) =>
    ["pipelines", projectId, pipelineId, "jobs"] as const,
  jobLog: (projectId: number, jobId: number) => ["job-log", projectId, jobId] as const,
  issues: ["issues"] as const,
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
      client.clear();
      client.setQueryData(queryKeys.session, null);
    },
  });
}

// ---- merge requests -------------------------------------------------------

export function useMergeRequests(scope: MrScope) {
  return useQuery({
    queryKey: queryKeys.mergeRequests(scope),
    queryFn: () => api.listMergeRequests(scope),
    refetchInterval: 60_000,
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
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.mergeRequest(projectId, iid) }),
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

export function useIssues() {
  return useQuery({
    queryKey: queryKeys.issues,
    queryFn: api.listIssues,
    refetchInterval: 120_000,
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
