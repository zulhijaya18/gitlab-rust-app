// Parse unified diff GitLab menjadi baris bernomor, dan tempatkan thread di baris.

import type { DiffFile, Discussion } from "../../api/types";

export type DiffLineKind = "hunk" | "add" | "del" | "context";

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
  /** Nomor baris di file lama (untuk "del" dan "context"). */
  oldNo: number | null;
  /** Nomor baris di file baru (untuk "add" dan "context"). */
  newNo: number | null;
}

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function parseDiff(diff: string): DiffLine[] {
  const lines: DiffLine[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const raw of diff.split("\n")) {
    const hunk = HUNK.exec(raw);
    if (hunk) {
      oldNo = Number(hunk[1]);
      newNo = Number(hunk[2]);
      lines.push({ kind: "hunk", text: raw, oldNo: null, newNo: null });
    } else if (raw.startsWith("+")) {
      lines.push({ kind: "add", text: raw.slice(1), oldNo: null, newNo: newNo++ });
    } else if (raw.startsWith("-")) {
      lines.push({ kind: "del", text: raw.slice(1), oldNo: oldNo++, newNo: null });
    } else if (raw.startsWith("\\")) {
      // "\ No newline at end of file": tidak ditampilkan.
    } else if (raw !== "" || lines.length > 0) {
      lines.push({ kind: "context", text: raw.slice(1), oldNo: oldNo++, newNo: newNo++ });
    }
  }
  // Baris kosong terakhir dari split bukan bagian diff.
  const last = lines[lines.length - 1];
  if (last?.kind === "context" && last.text === "") lines.pop();
  return lines;
}

export function countChanges(lines: DiffLine[]): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const l of lines) {
    if (l.kind === "add") additions++;
    else if (l.kind === "del") deletions++;
  }
  return { additions, deletions };
}

/** Key baris untuk menempelkan thread: nomor baru, atau nomor lama untuk baris yang dihapus. */
export function lineKey(line: DiffLine): string | null {
  if (line.newNo !== null) return `n${line.newNo}`;
  if (line.oldNo !== null) return `o${line.oldNo}`;
  return null;
}

export interface ParsedFile {
  file: DiffFile;
  lines: DiffLine[];
  additions: number;
  deletions: number;
  /** Thread per key baris (lihat `lineKey`). */
  threads: Map<string, Discussion[]>;
}

/**
 * Parse semua file dan tempatkan thread diff di barisnya.
 * Thread yang barisnya tidak ada di diff (mis. sudah usang) dikembalikan di `unplaced`.
 */
export function placeThreads(files: DiffFile[], discussions: Discussion[]) {
  const parsed: ParsedFile[] = files.map((file) => {
    const lines = parseDiff(file.diff);
    return { file, lines, ...countChanges(lines), threads: new Map() };
  });
  const unplaced: Discussion[] = [];

  for (const d of discussions) {
    const pos = d.notes[0]?.position;
    if (!pos) continue;
    const target = parsed.find((p) => p.file.newPath === pos.newPath || p.file.oldPath === pos.oldPath);
    const key = pos.newLine !== null ? `n${pos.newLine}` : pos.oldLine !== null ? `o${pos.oldLine}` : null;
    const exists = target && key && target.lines.some((l) => lineKey(l) === key);
    if (target && key && exists) {
      target.threads.set(key, [...(target.threads.get(key) ?? []), d]);
    } else {
      unplaced.push(d);
    }
  }
  return { parsed, unplaced };
}
