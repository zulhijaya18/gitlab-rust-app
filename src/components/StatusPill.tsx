import { translateStatus } from "../i18n";

export type Tone = "success" | "danger" | "warning" | "accent" | "muted";

/** Status pipeline/job/MR GitLab -> warna. */
const TONES: Record<string, Tone> = {
  success: "success",
  passed: "success",
  merged: "accent",
  opened: "success",
  failed: "danger",
  canceled: "muted",
  closed: "muted",
  skipped: "muted",
  manual: "muted",
  running: "warning",
  pending: "warning",
  created: "warning",
  preparing: "warning",
  scheduled: "warning",
  waiting_for_resource: "warning",
};

export function toneOf(status: string): Tone {
  return TONES[status] ?? "muted";
}

/** Label status sesuai bahasa aktif, mis. "success" -> "Passed" / "Berhasil". */
export function statusLabel(status: string): string {
  return translateStatus(status);
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`pill pill-${toneOf(status)}`}>{statusLabel(status)}</span>;
}
