import type { CSSProperties } from "react";
import type { Label } from "../api/types";

/** Label GitLab. Warna label dipakai untuk teks dan latar tipis. */
export function LabelChip({ label }: { label: Label | string }) {
  if (typeof label === "string") {
    return <span className="chip">{label}</span>;
  }
  return (
    <span className="chip chip-colored" style={{ "--chip": label.color } as CSSProperties}>
      {label.name}
    </span>
  );
}
