type Tone = "success" | "danger" | "warning" | "accent" | "muted";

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
  running: "accent",
  pending: "warning",
  created: "warning",
  waiting_for_resource: "warning",
};

export function StatusPill({ status }: { status: string }) {
  const tone = TONES[status] ?? "muted";
  return <span className={`pill pill-${tone}`}>{status.replace(/_/g, " ")}</span>;
}
