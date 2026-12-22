import { Fragment, useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import { lineKey, type ParsedFile } from "./diffLines";
import { ThreadCard } from "./ThreadCard";

/** File dengan baris lebih dari ini dibuka tertutup, supaya RAM tetap kecil. */
const AUTO_OPEN_MAX_LINES = 400;

interface Props {
  parsed: ParsedFile;
  projectId: number;
  iid: number;
  projectUrl?: string;
  /** Gulir ke file ini saat dibuka: key baris yang disorot (lihat `lineKey`), atau "" untuk header. */
  target?: string;
}

/** Satu file diff: header, baris bernomor, dan thread di baris terkait. */
export function DiffFile({ parsed, projectId, iid, projectUrl, target }: Props) {
  const { t } = useI18n();
  const { file, lines, additions, deletions, threads } = parsed;
  const [open, setOpen] = useState(lines.length <= AUTO_OPEN_MAX_LINES || threads.size > 0 || target !== undefined);
  const cardRef = useRef<HTMLElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (target === undefined) return;
    if (lineRef.current) lineRef.current.scrollIntoView({ block: "center" });
    else cardRef.current?.scrollIntoView({ block: "start" });
  }, [target]);

  const path = file.renamedFile ? `${file.oldPath} → ${file.newPath}` : file.newPath;
  const tag = file.newFile
    ? t("review.newFile")
    : file.deletedFile
      ? t("review.deletedFile")
      : file.renamedFile
        ? t("review.renamedFile")
        : null;

  return (
    <section className="diff-card" ref={cardRef}>
      <button className="diff-card-header" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="diff-card-path mono">{path}</span>
        <span className="diff-card-stats mono">
          <span className="diff-plus">+{additions}</span> <span className="diff-minus">-{deletions}</span>
          {tag && <span className="muted"> · {tag}</span>}
        </span>
      </button>

      {open ? (
        <div className="diff-lines mono">
          {lines.map((line, i) => {
            const key = lineKey(line);
            const isTarget = Boolean(target) && key === target;
            const lineThreads = key && line.kind !== "hunk" ? threads.get(key) : undefined;
            return (
              <Fragment key={i}>
                <div
                  ref={isTarget ? lineRef : undefined}
                  className={`diff-line diff-line-${line.kind}${isTarget ? " diff-line-target" : ""}`}
                >
                  <span className="diff-no">{line.kind === "hunk" ? "" : (line.newNo ?? line.oldNo)}</span>
                  <span className="diff-sign">{line.kind === "add" ? "+" : line.kind === "del" ? "-" : ""}</span>
                  <span className="diff-text">{line.text || " "}</span>
                </div>
                {lineThreads?.map((d) => (
                  <div key={d.id} className="diff-thread">
                    <ThreadCard discussion={d} projectId={projectId} iid={iid} projectUrl={projectUrl} />
                  </div>
                ))}
              </Fragment>
            );
          })}
        </div>
      ) : (
        <button className="diff-collapsed muted" onClick={() => setOpen(true)}>
          {t("review.showDiff", { count: lines.length })}
        </button>
      )}
    </section>
  );
}
