import { openUrl } from "@tauri-apps/plugin-opener";
import { useApproveMergeRequest, usePipelineJobs, useSession } from "../../api/queries";
import type { MrSummary } from "../../api/types";
import { Button } from "../../components/Button";
import { Markdown } from "../../components/Markdown";
import { statusLabel, toneOf } from "../../components/StatusPill";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime, relativeTime } from "../../lib/format";

interface Props {
  mr: MrSummary;
  onReview: () => void;
}

/** Ringkasan MR, tampil di dalam baris yang dibuka. */
export function MrPreviewPanel({ mr, onReview }: Props) {
  const me = useSession().data;
  const { t } = useI18n();
  const jobs = usePipelineJobs(mr.projectId, mr.pipeline?.id ?? null);
  const approve = useApproveMergeRequest(mr.projectId, mr.iid);
  const approvedByMe = mr.reviewers.some((r) => r.approved && r.username === me?.username);

  const reviewers = mr.reviewers.length
    ? mr.reviewers
        .map((r) => {
          const name = r.username === me?.username ? t("common.you") : r.name;
          return r.approved ? t("mr.reviewerApproved", { name }) : name;
        })
        .join(", ")
    : "–";

  return (
    <>
      <div className="detail-top">
        <span className="mono detail-path">
          <span className="muted">{mr.projectPath}</span> {mr.sourceBranch} → {mr.targetBranch}
        </span>
        <div className="detail-top-actions">
          <Button onClick={() => openUrl(mr.webUrl)}>{t("common.openInBrowser")}</Button>
          <Button onClick={() => approve.mutate()} disabled={approve.isPending || approvedByMe || mr.state !== "opened"}>
            {approvedByMe ? t("common.approved") : approve.isPending ? t("common.approving") : t("common.approve")}
          </Button>
          <Button variant="primary" onClick={onReview}>
            {t("mr.openReview")}
          </Button>
        </div>
      </div>

      {approve.error && <p className="error">{String(approve.error)}</p>}

      <dl className="detail-facts">
        <div>
          <dt>{t("mr.author")}</dt>
          <dd>{mr.author ? (mr.author.username === me?.username ? t("common.you") : mr.author.name) : "–"}</dd>
        </div>
        <div>
          <dt>{t("mr.reviewers")}</dt>
          <dd>{reviewers}</dd>
        </div>
        <div>
          <dt>{t("review.check.approvals")}</dt>
          <dd>
            {t("review.check.approvalsValue", {
              approved: mr.approvals,
              total: Math.max(mr.reviewers.length, mr.approvals),
            })}
          </dd>
        </div>
        <div>
          <dt>{t("mr.changes")}</dt>
          <dd>
            {mr.changes ? (
              <>
                <span className="mono diff-plus">+{mr.changes.additions}</span>{" "}
                <span className="mono diff-minus">-{mr.changes.deletions}</span>{" "}
                {t("mr.changesIn", { count: mr.changes.fileCount })}
              </>
            ) : (
              "–"
            )}
          </dd>
        </div>
        <div>
          <dt>{t("common.commentsLabel")}</dt>
          <dd>{mr.userNotesCount}</dd>
        </div>
        <div>
          <dt>{t("common.created")}</dt>
          <dd title={formatDateTime(mr.createdAt)}>{formatDate(mr.createdAt)}</dd>
        </div>
        <div>
          <dt>{t("common.updated")}</dt>
          <dd title={formatDateTime(mr.updatedAt)}>{relativeTime(mr.updatedAt)}</dd>
        </div>
      </dl>

      {mr.pipeline && (
        <section>
          <h4 className="section-label">{t("mr.pipeline", { id: mr.pipeline.id })}</h4>
          {jobs.isPending && <p className="muted">{t("mr.loadingJobs")}</p>}
          <div className="chips">
            {jobs.data?.map((job) => (
              <span key={job.id} className={`pill pill-${toneOf(job.status)}`}>
                {job.name} · {statusLabel(job.status).toLowerCase()}
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="detail-body">
        {mr.description ? (
          <Markdown text={mr.description} baseUrl={mr.projectUrl} />
        ) : (
          <p className="muted">{t("review.noDescription")}</p>
        )}
      </div>
    </>
  );
}
