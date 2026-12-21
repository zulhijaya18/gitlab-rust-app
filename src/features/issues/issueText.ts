// Helper teks issue: checklist Markdown, nama project, due date.

import type { Issue, IssueScope } from "../../api/types";
import { translate } from "../../i18n";
import { daysUntil, formatShortDate } from "../../lib/format";

export interface ChecklistItem {
  text: string;
  done: boolean;
}

const TASK = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;

/** Pisahkan task list Markdown (`- [ ]`, `- [x]`) dari isi deskripsi. */
export function splitChecklist(description: string | null): { body: string; items: ChecklistItem[] } {
  const items: ChecklistItem[] = [];
  const body: string[] = [];
  for (const line of (description ?? "").split("\n")) {
    const match = TASK.exec(line);
    if (match) items.push({ done: match[1] !== " ", text: match[2] });
    else body.push(line);
  }
  return { body: body.join("\n").trim(), items };
}

/** "platform/web-app#214" -> { path: "platform/web-app", short: "web-app" }. */
export function projectOf(issue: Issue): { path: string; short: string } {
  const path = issue.references.full.split("#")[0];
  return { path, short: path.split("/").pop() ?? path };
}

/** Due date dekat (3 hari) atau sudah lewat. */
export function isDueSoon(issue: Issue): boolean {
  return issue.dueDate !== null && issue.state === "opened" && daysUntil(issue.dueDate) <= 3;
}

/** Teks kanan atas di baris daftar: due date, milestone, atau "No due date" (sesuai bahasa). */
export function scheduleText(issue: Issue): string {
  if (issue.dueDate) return translate("issues.due", { date: formatShortDate(issue.dueDate) });
  return issue.milestone?.title ?? translate("issues.noDue");
}

/** URL web project issue ini, mis. "https://gitlab.com/platform/web-app". */
export function projectUrl(issue: Issue): string {
  return issue.webUrl.replace(/\/-\/issues\/\d+$/, "");
}

/** URL halaman "New issue" di project yang sama dengan issue ini. */
export function newIssueUrl(issue: Issue): string {
  return `${projectUrl(issue)}/-/issues/new`;
}

const CLOSED_LABELS = ["closed", "closed this sprint"];
const NEED_TO_DO_LABELS = ["wip", "staging", "open", "to do", "bug/improvement", "bug/improvements"];

/** Huruf kecil, dan spasi di sekitar "/" dibuang: "Bug / Improvements" -> "bug/improvements". */
const normalize = (name: string) => name.toLowerCase().replace(/\s*\/\s*/g, "/").trim();

const hasAny = (issue: Issue, names: string[]) =>
  issue.labels.some((l) => names.includes(normalize(l.name)));

/**
 * Penyaring label tiap tab. Server sudah menyaring sebagian (commands/issues.rs);
 * ini menjaga hasil tetap benar kalau GitLab membedakan huruf besar/kecil,
 * dan menangani "salah satu label" yang tidak bisa diminta ke API.
 */
export function matchesScope(issue: Issue, scope: IssueScope): boolean {
  switch (scope) {
    case "assigned":
      return !hasAny(issue, CLOSED_LABELS);
    case "needToDo":
      return !hasAny(issue, CLOSED_LABELS) && hasAny(issue, NEED_TO_DO_LABELS);
    case "closed":
      return hasAny(issue, CLOSED_LABELS);
    default:
      return true;
  }
}
