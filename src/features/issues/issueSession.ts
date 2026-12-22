// Sesi kerja Claude Code per issue. ID-nya diingat di komputer ini, statusnya disimpan
// di luar komponen karena baris daftar di-unmount saat digulir atau pindah layar.

import { useSyncExternalStore } from "react";
import { api } from "../../api/invoke";
import type { Issue } from "../../api/types";
import { projectUrl } from "./issueText";

const KEY = "glab-rust.issueSessions";

export interface IssueSession {
  /** null sebelum sesi pertama dibuat. */
  id: string | null;
  busy: "creating" | "opening" | null;
  /** Sesi tersimpan sudah dihapus dari Claude Code. */
  missing: boolean;
  error: string | null;
}

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

const ids = load();
const sessions = new Map<string, IssueSession>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** webUrl tidak dipakai langsung karena GitLab punya dua bentuk URL issue. */
const keyOf = (issue: Issue) => `${projectUrl(issue)}#${issue.iid}`;

function get(key: string): IssueSession {
  let session = sessions.get(key);
  if (!session) {
    session = { id: ids[key] ?? null, busy: null, missing: false, error: null };
    sessions.set(key, session);
  }
  return session;
}

function patch(key: string, next: Partial<IssueSession>) {
  sessions.set(key, { ...get(key), ...next });
  listeners.forEach((notify) => notify());
}

export function useIssueSession(issue: Issue): IssueSession {
  return useSyncExternalStore(subscribe, () => get(keyOf(issue)));
}

export function showSessionError(issue: Issue, error: string | null) {
  patch(keyOf(issue), { error });
}

async function open(key: string, id: string) {
  patch(key, { busy: "opening" });
  const found = await api.openIssueSession(id);
  patch(key, { missing: !found });
}

async function run(key: string, work: () => Promise<void>) {
  if (get(key).busy) return;
  patch(key, { error: null, missing: false });
  try {
    await work();
  } catch (error) {
    patch(key, { error: String(error) });
  } finally {
    patch(key, { busy: null });
  }
}

/** Buat sesi baru di `folder`, simpan ID-nya, lalu buka di Claude Desktop. */
export function startIssueSession(issue: Issue, folder: string) {
  const key = keyOf(issue);
  return run(key, async () => {
    patch(key, { busy: "creating" });
    const id = crypto.randomUUID();
    await api.createIssueSession(id, folder, {
      reference: issue.references.full,
      title: issue.title,
      url: issue.webUrl,
      labels: issue.labels.map((l) => l.name),
      description: issue.description ?? "",
    });
    // Disimpan sebelum dibuka: kalau gagal terbuka, klik berikutnya memakai sesi ini.
    ids[key] = id;
    localStorage.setItem(KEY, JSON.stringify(ids));
    patch(key, { id });
    await open(key, id);
  });
}

/** Buka lagi sesi yang sudah ada. */
export function continueIssueSession(issue: Issue, id: string) {
  const key = keyOf(issue);
  return run(key, () => open(key, id));
}
