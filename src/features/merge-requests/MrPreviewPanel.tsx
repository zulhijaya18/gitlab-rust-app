import { openUrl } from "@tauri-apps/plugin-opener";
import { useApproveMergeRequest, usePipelineJobs, useSession } from "../../api/queries";
import type { MrSummary } from "../../api/types";
import { Button } from "../../components/Button";
import { Markdown } from "../../components/Markdown";
import { statusLabel, toneOf } from "../../components/StatusPill";
import { useI18n } from "../../i18n";

interface Props {
  mr: MrSummary;
  onReview: () => void;
}

/** Ringkasan MR yang dipilih di daftar. */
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
    <aside className="detail-card">
      <p className="mono muted">
        {mr.projectPath} !{mr.iid}
      </p>
      <h2 className="detail-title">{mr.title}</h2>
      <p className="mono detail-branch">
        {mr.sourceBranch} → {mr.targetBranch}
      </p>

      {mr.description && (
        <div className="detail-body">
          <Markdown text={mr.description} baseUrl={mr.projectUrl} />
        </div>
      )}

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

      <dl className="meta-list">
        <dt>{t("mr.author")}</dt>
        <dd>{mr.author ? (mr.author.username === me?.username ? t("common.you") : mr.author.name) : "–"}</dd>
        <dt>{t("mr.reviewers")}</dt>
        <dd>{reviewers}</dd>
        <dt>{t("mr.changes")}</dt>
        <dd className="mono">
          {mr.changes ? (
            <>
              <span className="diff-plus">+{mr.changes.additions}</span>{" "}
              <span className="diff-minus">-{mr.changes.deletions}</span>{" "}
              {t("mr.changesIn", { count: mr.changes.fileCount })}
            </>
          ) : (
            "–"
          )}
        </dd>
      </dl>

      {approve.error && <p className="error">{String(approve.error)}</p>}

      <div className="detail-actions">
        <Button variant="primary" onClick={onReview}>
          {t("mr.openReview")}
        </Button>
        <Button onClick={() => approve.mutate()} disabled={approve.isPending || approvedByMe || mr.state !== "opened"}>
          {approvedByMe ? t("common.approved") : approve.isPending ? t("common.approving") : t("common.approve")}
        </Button>
        <Button className="detail-actions-wide" onClick={() => openUrl(mr.webUrl)}>
          {t("common.openInBrowser")}
        </Button>
      </div>
    </aside>
  );
}
