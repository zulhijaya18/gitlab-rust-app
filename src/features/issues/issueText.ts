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

/**
 * URL web project issue ini, mis. "https://gitlab.com/platform/web-app".
 * GitLab baru memakai ".../-/work_items/12", bukan ".../-/issues/12".
 */
export function projectUrl(issue: Issue): string {
  return issue.webUrl.replace(/\/-\/(?:issues|work_items)\/\d+$/, "");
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

/**
 * Alur status issue, semuanya lewat label:
 *   open / staging / to do / bug/improvement -> wip -> engineer review -> pm review
 *   pm review -> wip (ada feedback, dikerjakan ulang) atau closed (oleh PM)
 */
const ENTRY_LABELS = ["open", "staging", "to do", "bug/improvement", "bug/improvements"];

/** Tombol "Close issue (done)" disembunyikan sementara. Ubah ke true untuk menampilkannya lagi. */
const SHOW_CLOSE_MOVE = false;

export interface IssueMove {
  /** Key i18n untuk teks tombol. */
  key:
    | "issues.move.start"
    | "issues.move.toEngineer"
    | "issues.move.toPm"
    | "issues.move.rework"
    | "issues.move.close";
  /** Label yang ditambah (nama baku, dicocokkan ke project di sisi Rust). */
  add: string[];
  /** Label yang dilepas, persis seperti tertulis di issue. */
  remove: string[];
  close: boolean;
}

/** Perpindahan yang tersedia untuk tahap issue saat ini. Kosong kalau issue sudah closed. */
export function movesFor(issue: Issue): IssueMove[] {
  if (issue.state !== "opened") return [];
  const named = (names: string[]) =>
    issue.labels.map((l) => l.name).filter((name) => names.includes(normalize(name)));

  if (hasAny(issue, ["pm review"])) {
    const remove = named(["pm review"]);
    const moves: IssueMove[] = [{ key: "issues.move.rework", add: ["wip"], remove, close: false }];
    if (SHOW_CLOSE_MOVE) moves.push({ key: "issues.move.close", add: ["closed"], remove, close: true });
    return moves;
  }
  if (hasAny(issue, ["engineer review"])) {
    return [{ key: "issues.move.toPm", add: ["pm review"], remove: named(["engineer review"]), close: false }];
  }
  if (hasAny(issue, ["wip"])) {
    return [{ key: "issues.move.toEngineer", add: ["engineer review"], remove: named(["wip"]), close: false }];
  }
  if (hasAny(issue, ENTRY_LABELS)) {
    return [{ key: "issues.move.start", add: ["wip"], remove: named(ENTRY_LABELS), close: false }];
  }
  return [];
}
