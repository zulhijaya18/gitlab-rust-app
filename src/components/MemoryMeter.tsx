import { useMemoryUsage } from "../api/queries";
import { formatBytes } from "../lib/format";

/** RAM proses Rust aplikasi ini. Proses webview tidak ikut dihitung. */
export function MemoryMeter() {
  const { data } = useMemoryUsage();
  return (
    <div className="memory-meter" title="RAM proses Rust (tanpa webview)">
      <span className="muted">Memory</span>
      <span className="mono">{data ? formatBytes(data.rssBytes) : "–"}</span>
    </div>
  );
}
