// Hasil AI review per MR. Disimpan di luar komponen supaya review tetap berjalan
// saat pindah tab atau layar. Hilang saat app ditutup atau logout.

import { useSyncExternalStore } from "react";
import { api } from "../../api/invoke";
import type { AgentActivity, AiReview, DiffLineRef, Finding, ReviewRequest } from "../../api/types";

export interface FindingComment {
  text: string;
  status: "editing" | "sending" | "sent";
  error: string | null;
}

export interface MrReview {
  /** Terisi selama Claude bekerja. */
  runId: string | null;
  activity: AgentActivity | null;
  /** Hasil terakhir, tanpa temuan yang sudah ditutup. */
  result: AiReview | null;
  /** Komentar per temuan: yang sedang ditulis, dikirim, atau sudah terkirim. */
  comments: Map<Finding, FindingComment>;
  /** Folder project terpasang saat review dimulai. */
  hadFolder: boolean;
  focus: string;
  error: string | null;
}

const EMPTY: MrReview = {
  runId: null,
  activity: null,
  result: null,
  comments: new Map(),
  hadFolder: false,
  focus: "",
  error: null,
};

const reviews = new Map<string, MrReview>();
const listeners = new Set<() => void>();
const keyOf = (projectId: number, iid: number) => `${projectId}:${iid}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function patch(key: string, next: Partial<MrReview>) {
  reviews.set(key, { ...(reviews.get(key) ?? EMPTY), ...next });
  listeners.forEach((notify) => notify());
}

export function useMrReview(projectId: number, iid: number): MrReview {
  return useSyncExternalStore(subscribe, () => reviews.get(keyOf(projectId, iid)) ?? EMPTY);
}

export function setReviewFocus(projectId: number, iid: number, focus: string) {
  patch(keyOf(projectId, iid), { focus });
}

/** Mulai review. Hasil lama tetap tampil sampai hasil baru selesai. */
export async function startMrReview(request: Omit<ReviewRequest, "runId">) {
  const key = keyOf(request.projectId, request.iid);
  if (reviews.get(key)?.runId) return;
  const runId = crypto.randomUUID();
  patch(key, { runId, activity: null, error: null });
  // Hasil dari proses yang sudah dibatalkan diabaikan.
  const isCurrent = () => reviews.get(key)?.runId === runId;
  try {
    const result = await api.reviewMergeRequest({ ...request, runId }, (activity) => {
      if (isCurrent()) patch(key, { activity });
    });
    if (isCurrent()) patch(key, { runId: null, result, comments: new Map(), hadFolder: request.folder !== null });
  } catch (error) {
    if (isCurrent()) patch(key, { runId: null, error: String(error) });
  }
}

export function cancelMrReview(projectId: number, iid: number) {
  const key = keyOf(projectId, iid);
  const runId = reviews.get(key)?.runId;
  if (!runId) return;
  patch(key, { runId: null });
  void api.cancelAgent(runId);
}

export function dismissFinding(projectId: number, iid: number, finding: Finding) {
  const key = keyOf(projectId, iid);
  const result = reviews.get(key)?.result;
  if (result) patch(key, { result: { ...result, findings: result.findings.filter((f) => f !== finding) } });
}

/** Tulis, ubah, atau tutup (null) komentar untuk sebuah temuan. */
export function setFindingComment(projectId: number, iid: number, finding: Finding, comment: FindingComment | null) {
  const key = keyOf(projectId, iid);
  const comments = new Map(reviews.get(key)?.comments);
  if (comment) comments.set(finding, comment);
  else comments.delete(finding);
  patch(key, { comments });
}

/** Kirim komentar ke GitLab. Mengembalikan true kalau terkirim. */
export async function sendFindingComment(projectId: number, iid: number, finding: Finding, line: DiffLineRef | null) {
  const review = reviews.get(keyOf(projectId, iid));
  const comment = review?.comments.get(finding);
  if (!review?.result?.sha || comment?.status !== "editing" || !comment.text.trim()) return false;
  const set = (next: Partial<FindingComment>) => {
    // Temuan bisa sudah diganti review baru selama pengiriman.
    if (reviews.get(keyOf(projectId, iid))?.comments.has(finding)) {
      setFindingComment(projectId, iid, finding, { ...comment, error: null, ...next });
    }
  };
  set({ status: "sending" });
  try {
    await api.commentReviewFinding(projectId, iid, review.result.sha, comment.text.trim(), line);
    set({ status: "sent" });
    return true;
  } catch (error) {
    set({ status: "editing", error: String(error) });
    return false;
  }
}

/** Hentikan dan buang semua review. Dipanggil saat logout. */
export function clearMrReviews() {
  for (const { runId } of reviews.values()) if (runId) void api.cancelAgent(runId);
  reviews.clear();
  listeners.forEach((notify) => notify());
}
