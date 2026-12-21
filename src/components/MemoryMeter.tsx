import { useMemoryUsage } from "../api/queries";
import { formatBytes } from "../lib/format";
import { useI18n } from "../i18n";

/** Target RAM seluruh aplikasi (README: di bawah 150 MB). */
const TARGET_BYTES = 150 * 1024 * 1024;

/** RAM proses Rust aplikasi ini. Proses webview tidak ikut dihitung. */
export function MemoryMeter() {
  const { data } = useMemoryUsage();
  const { t } = useI18n();
  const ratio = data ? data.rssBytes / TARGET_BYTES : 0;
  const tone = ratio > 0.9 ? "danger" : ratio > 0.6 ? "warning" : "success";

  return (
    <div className="memory-meter" title={t("memory.tooltip")}>
      <span className="muted">{t("memory.label")}</span>
      <span className={`mono memory-value memory-${tone}`}>{data ? formatBytes(data.rssBytes) : "–"}</span>
    </div>
  );
}
