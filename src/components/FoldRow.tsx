import type { ReactNode } from "react";
import { Icon } from "./icons/Icon";

interface Props {
  open: boolean;
  onToggle: () => void;
  onDoubleClick?: () => void;
  title: string;
  /** Chip di depan judul, mis. "Draft". */
  badge?: ReactNode;
  /** mis. "web-app !482". */
  reference: string;
  /** Info singkat di ujung kanan. */
  side: ReactNode;
  /** Detail, hanya di-render saat terbuka. */
  children: ReactNode;
}

/** Baris daftar yang detailnya terbuka di bawah judul. */
export function FoldRow({ open, onToggle, onDoubleClick, title, badge, reference, side, children }: Props) {
  return (
    <article className={open ? "fold fold-open" : "fold"}>
      <button
        className="fold-head"
        aria-expanded={open}
        // Klik kedua dari klik ganda tidak menutup baris lagi.
        onClick={(e) => e.detail <= 1 && onToggle()}
        onDoubleClick={onDoubleClick}
      >
        <span className="fold-icon">
          <Icon name="chevron-left" size={14} />
        </span>
        <span className="fold-title" title={open ? undefined : title}>
          {badge}
          {title}
        </span>
        <span className="fold-ref mono">{reference}</span>
        <span className="fold-side">{side}</span>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </article>
  );
}
