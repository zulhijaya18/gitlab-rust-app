import { useQueryClient } from "@tanstack/react-query";
import { queryKeys, useAgentModels } from "../../api/queries";
import type { DiffLineRef, Finding, MergeRequest } from "../../api/types";
import { Button } from "../../components/Button";
import { ModelSelect } from "../../components/ModelSelect";
import { useI18n } from "../../i18n";
import { useModelChoice } from "../../lib/modelChoice";
import { useSavedFolders } from "../../lib/repoFolder";
import { lineKey, type ParsedFile } from "./diffLines";
import {
  cancelMrReview,
  dismissFinding,
  sendFindingComment,
  setFindingComment,
  setReviewFocus,
  startMrReview,
  useMrReview,
  type FindingComment,
} from "./mrReviews";

const TONE = { high: "danger", medium: "warning", low: "muted" } as const;

interface Props {
  mr: MergeRequest;
  projectUrl: string;
  /** File di tab Files. Temuan di file lain tidak punya tombol "Show in diff". */
  files: ParsedFile[];
  onShow: (finding: Finding) => void;
}

/** Tab "AI review": minta review ke Claude Code, baca temuannya, dan jadikan komentar kalau perlu. */
export function AiReviewTab({ mr, projectUrl, files, onShow }: Props) {
  const { t, locale } = useI18n();
  const { projectId, iid } = mr;
  const models = useAgentModels();
  const catalog = models.data;
  const [model, setModel] = useModelChoice(catalog);
  const folder = useSavedFolders()[projectUrl]?.path ?? null;
  const { runId, activity, result, comments, hadFolder, focus, error } = useMrReview(projectId, iid);
  const running = runId !== null;
  const outdated = result !== null && result.sha !== mr.sha;

  function start() {
    if (!catalog) return;
    void startMrReview({
      projectId,
      iid,
      model: model ?? catalog.defaultModel?.id ?? null,
      folder,
      focus: focus.trim(),
      language: locale === "id" ? "Indonesian" : "English",
    });
  }

  return (
    <section className="ai-panel ai-review" aria-label={t("review.tab.ai")}>
      {running ? (
        <div className="ai-row" role="status">
          <span className="muted">{t("aiReview.running")}</span>
          {activity && (
            <span className="ai-note ai-activity">
              {"read" in activity
                ? t("ai.activity.read", { file: activity.read })
                : t("ai.activity.search", { pattern: activity.search })}
            </span>
          )}
          <span className="ai-spacer" />
          <Button onClick={() => cancelMrReview(projectId, iid)}>{t("common.cancel")}</Button>
        </div>
      ) : (
        <>
          <div className="ai-row">
            {catalog ? (
              <>
                <ModelSelect catalog={catalog} value={model} onChange={setModel} disabled={false} />
                <span className="ai-note">{t(folder ? "aiReview.privacyCode" : "aiReview.privacy")}</span>
              </>
            ) : (
              <span className="ai-note">
                {models.error ? String(models.error) : t(models.isPending ? "common.loading" : "ai.noAgent")}
              </span>
            )}
          </div>
          <form
            className="ai-row"
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <input
              aria-label={t("aiReview.focus")}
              placeholder={t("aiReview.focus")}
              value={focus}
              onChange={(e) => setReviewFocus(projectId, iid, e.target.value)}
            />
            <Button type="submit" variant={result ? "ghost" : "primary"} disabled={!catalog}>
              {t(result ? "aiReview.again" : "aiReview.start")}
            </Button>
          </form>
        </>
      )}

      {error && <p className="error">{error}</p>}

      {result && (
        <>
          {outdated && <p className="ai-warning">{t("aiReview.outdated")}</p>}
          {result.findings.length === 0 && <p className="ai-finding muted">{t("aiReview.none")}</p>}
          {result.findings.map((f, i) => (
            <FindingCard
              key={`${i}:${f.title}`}
              mr={mr}
              finding={f}
              file={files.find((p) => p.file.newPath === f.file)}
              comment={comments.get(f)}
              canComment={result.sha !== null && !outdated}
              onShow={onShow}
            />
          ))}
          <div className="ai-sources">
            <span className="muted">
              {t(result.readCode ? "aiReview.scopeCode" : hadFolder ? "aiReview.scopeNoCommit" : "aiReview.scopeDiff")}
              {result.truncated && ` ${t("aiReview.truncated")}`}
            </span>
          </div>
          {result.skipped.length > 0 && <FileList label={t("aiReview.skipped", { count: result.skipped.length })} files={result.skipped} />}
          {result.files.length > 0 && <FileList label={t("ai.filesRead", { count: result.files.length })} files={result.files} />}
        </>
      )}
    </section>
  );
}

interface FindingProps {
  mr: MergeRequest;
  finding: Finding;
  /** File diff temuan ini, kalau ada. */
  file: ParsedFile | undefined;
  comment: FindingComment | undefined;
  /** false kalau MR sudah berubah: nomor barisnya bisa salah. */
  canComment: boolean;
  onShow: (finding: Finding) => void;
}

function FindingCard({ mr, finding, file, comment, canComment, onShow }: FindingProps) {
  const { t } = useI18n();
  const client = useQueryClient();
  const { projectId, iid } = mr;
  const line = lineRef(finding, file);
  const sent = comment?.status === "sent";
  const set = (next: FindingComment | null) => setFindingComment(projectId, iid, finding, next);

  async function send() {
    if (await sendFindingComment(projectId, iid, finding, line)) {
      void client.invalidateQueries({ queryKey: queryKeys.mrDiscussions(projectId, iid) });
    }
  }

  return (
    <article className="ai-finding">
      <div className="ai-finding-head">
        <span className={`pill pill-${TONE[finding.severity]}`}>{t(`aiReview.severity.${finding.severity}`)}</span>
        <strong>{finding.title}</strong>
      </div>
      {/* Teks polos, bukan Markdown: isi MR bisa memancing gambar atau link berbahaya. */}
      <p>{finding.body}</p>
      <div className="ai-finding-file mono muted">
        {finding.line ? `${finding.file}:${finding.line.slice(1)}` : finding.file}
      </div>
      <div className="ai-finding-actions">
        {file && <Button onClick={() => onShow(finding)}>{t("aiReview.show")}</Button>}
        {!comment && (
          <Button
            disabled={!canComment}
            title={canComment ? undefined : t("aiReview.outdated")}
            onClick={() => set({ text: commentText(finding, line), status: "editing", error: null })}
          >
            {t("aiReview.comment")}
          </Button>
        )}
        {comment?.status !== "sending" && (
          <Button onClick={() => dismissFinding(projectId, iid, finding)}>{t("aiReview.dismiss")}</Button>
        )}
        {sent && <span className="pill pill-success">{t("aiReview.commented")}</span>}
      </div>

      {comment && !sent && (
        <div className="comment-box">
          <textarea
            autoFocus
            rows={6}
            aria-label={t("aiReview.comment")}
            value={comment.text}
            disabled={comment.status === "sending"}
            onChange={(e) => set({ ...comment, text: e.target.value })}
          />
          {comment.error && <p className="error">{comment.error}</p>}
          <div className="comment-box-actions">
            <span className="ai-note">{t(line ? "aiReview.commentOnLine" : "aiReview.commentGeneral")}</span>
            <span className="ai-spacer" />
            <Button disabled={comment.status === "sending"} onClick={() => set(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              disabled={!canComment || comment.status === "sending" || !comment.text.trim()}
              onClick={send}
            >
              {t(comment.status === "sending" ? "aiReview.posting" : "aiReview.post")}
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

/** Posisi temuan di diff, atau null kalau tidak menunjuk satu baris. */
function lineRef(finding: Finding, file: ParsedFile | undefined): DiffLineRef | null {
  const line = finding.line ? file?.lines.find((l) => lineKey(l) === finding.line) : undefined;
  if (!file || !line) return null;
  return { oldPath: file.file.oldPath, newPath: file.file.newPath, oldLine: line.oldNo, newLine: line.newNo };
}

/** Teks awal komentar. Komentar umum menyebut nama filenya. */
function commentText(finding: Finding, line: DiffLineRef | null): string {
  const text = `**${finding.title}**\n\n${finding.body}`;
  return line || !finding.file ? text : `${text}\n\n\`${finding.file}\``;
}

function FileList({ label, files }: { label: string; files: string[] }) {
  return (
    <details className="ai-sources">
      <summary>{label}</summary>
      <ul className="mono">
        {files.map((file) => (
          <li key={file}>{file}</li>
        ))}
      </ul>
    </details>
  );
}
