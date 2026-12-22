// Sesi "Edit with AI" per issue. Disimpan di luar komponen karena baris daftar
// di-unmount saat digulir atau pindah layar, sementara agent masih bekerja.

import { useSyncExternalStore } from "react";
import { api } from "../../api/invoke";
import type { AgentActivity, Issue } from "../../api/types";

export interface IssueDraft {
  /** Deskripsi di GitLab saat draf dibuat; pembanding dan pengaman saat menyimpan. */
  base: string;
  /** null sebelum draf pertama selesai. */
  draft: string | null;
  instruction: string;
  view: "changes" | "preview" | "edit";
  /** Terisi selama agent bekerja. */
  runId: string | null;
  activity: AgentActivity | null;
  /** File yang dibaca untuk draf ini, dan hal yang tidak bisa dipastikan dari kode. */
  files: string[];
  unverified: string[];
  error: string | null;
  conflict: boolean;
}

const drafts = new Map<number, IssueDraft>();
const listeners = new Set<() => void>();

function put(issueId: number, draft: IssueDraft | null) {
  if (draft) drafts.set(issueId, draft);
  else drafts.delete(issueId);
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIssueDraft(issueId: number): IssueDraft | undefined {
  return useSyncExternalStore(subscribe, () => drafts.get(issueId));
}

export function openIssueDraft(issue: Issue) {
  put(issue.id, {
    base: issue.description ?? "",
    draft: null,
    instruction: "",
    view: "changes",
    runId: null,
    activity: null,
    files: [],
    unverified: [],
    error: null,
    conflict: false,
  });
}

export function patchIssueDraft(issueId: number, patch: Partial<IssueDraft>) {
  const current = drafts.get(issueId);
  if (current) put(issueId, { ...current, ...patch });
}

/** Tutup panel, buang draf, dan hentikan agent kalau masih bekerja. */
export function closeIssueDraft(issueId: number) {
  cancelIssueDraft(issueId);
  put(issueId, null);
}

export function cancelIssueDraft(issueId: number) {
  const runId = drafts.get(issueId)?.runId;
  if (!runId) return;
  patchIssueDraft(issueId, { runId: null });
  void api.cancelAgent(runId);
}

export interface RunOptions {
  model: string | null;
  /** Folder yang boleh dibaca agent, atau null. */
  folder: string | null;
}

/** Minta draf baru, atau revisi kalau draf sudah ada. */
export async function runIssueDraft(issue: Issue, instruction: string, { model, folder }: RunOptions) {
  const current = drafts.get(issue.id);
  if (!current || current.runId) return;
  // Draf pertama memakai deskripsi terbaru; revisi tetap memakai pembanding yang sama.
  const base = current.draft === null ? (issue.description ?? "") : current.base;
  const runId = crypto.randomUUID();
  patchIssueDraft(issue.id, { base, runId, activity: null, error: null });

  // Hasil dari proses yang sudah dibatalkan atau diganti diabaikan.
  const finish = (patch: Partial<IssueDraft>) => {
    if (drafts.get(issue.id)?.runId === runId) patchIssueDraft(issue.id, { ...patch, runId: null });
  };
  try {
    const input = {
      title: issue.title,
      labels: issue.labels.map((l) => l.name),
      description: base,
      draft: current.draft ?? undefined,
      instruction,
    };
    const result = await api.draftIssueDescription({ runId, model, input, folder }, (activity) => {
      if (drafts.get(issue.id)?.runId === runId) patchIssueDraft(issue.id, { activity });
    });
    finish({
      draft: result.description,
      files: result.files,
      unverified: result.unverified,
      instruction: "",
      view: "changes",
    });
  } catch (error) {
    finish({ error: String(error) });
  }
}

/** Buang semua sesi. Dipanggil saat logout. */
export function clearIssueDrafts() {
  [...drafts.keys()].forEach(closeIssueDraft);
}
