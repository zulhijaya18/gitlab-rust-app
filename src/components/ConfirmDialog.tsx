import { useEffect } from "react";
import { useI18n } from "../i18n";
import { Button } from "./Button";

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  /** Tombol konfirmasi merah untuk aksi yang merusak. */
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Dialog konfirmasi modal. Esc atau klik di luar kotak membatalkan. */
export function ConfirmDialog({ title, message, confirmLabel, danger, busy, onConfirm, onCancel }: Props) {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="dialog-backdrop" onMouseDown={onCancel}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3 id="dialog-title">{title}</h3>
        <p className="muted">{message}</p>
        <div className="dialog-actions">
          <Button autoFocus onClick={onCancel} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
