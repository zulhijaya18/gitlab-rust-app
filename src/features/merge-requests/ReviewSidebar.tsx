import type { Approvals, Discussion, Job, MergeRequest, User } from "../../api/types";
import { StatusPill, statusLabel, toneOf } from "../../components/StatusPill";
import { useI18n } from "../../i18n";
import { formatDuration } from "../../lib/format";

interface Props {
  mr: MergeRequest;
  approvals: Approvals | undefined;
  jobs: Job[] | undefined;
  discussions: Discussion[];
  me: User | null | undefined;
}

/** Panel kanan layar review: cek merge, job pipeline, dan reviewer. */
export function ReviewSidebar({ mr, approvals, jobs, discussions, me }: Props) {
  const { t } = useI18n();
  const approved = approvals?.approvedBy ?? [];
  const required = approvals?.approvalsRequired || Math.max(mr.reviewers.length, approved.length);
  const openThreads = discussions.filter((d) => d.notes[0]?.resolvable && !d.notes[0]?.resolved).length;
  const approvalsDone = approved.length >= required;

  return (
    <aside className="review-aside">
      <section className="review-box">
        <h4 className="section-label">{t("review.checks")}</h4>
        <dl className="check-list">
          <dt>{t("review.check.conflicts")}</dt>
          <dd className={mr.hasConflicts ? "tone-danger" : "tone-success"}>
            {mr.hasConflicts ? t("review.check.hasConflicts") : t("review.check.ok")}
          </dd>

          <dt>
            {mr.headPipeline ? t("review.check.pipeline", { id: mr.headPipeline.id }) : t("review.check.noPipeline")}
          </dt>
          <dd className={mr.headPipeline ? `tone-${toneOf(mr.headPipeline.status)}` : "muted"}>
            {mr.headPipeline ? statusLabel(mr.headPipeline.status) : t("review.check.none")}
          </dd>

          <dt>{t("review.check.approvals")}</dt>
          <dd className={approvalsDone ? "tone-success" : "tone-warning"}>
            {t("review.check.approvalsValue", { approved: approved.length, total: required })}
          </dd>

          <dt>{t("review.check.threads")}</dt>
          <dd className={openThreads > 0 ? "tone-warning" : "tone-success"}>
            {openThreads > 0 ? t("review.check.threadsOpen", { count: openThreads }) : t("review.check.threadsResolved")}
          </dd>
        </dl>
      </section>

      {jobs && jobs.length > 0 && (
        <section className="review-box">
          <h4 className="section-label">{t("review.jobs")}</h4>
          <ul className="job-list">
            {jobs.map((job) => (
              <li key={job.id}>
                <div>
                  <div className="mono job-name">{job.name}</div>
                  <div className="muted job-meta">
                    {job.stage} · {formatDuration(job.duration)}
                  </div>
                </div>
                <StatusPill status={job.status} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="review-box">
        <h4 className="section-label">{t("review.reviewers")}</h4>
        {mr.reviewers.length === 0 && <p className="muted">{t("review.noReviewers")}</p>}
        <dl className="check-list">
          {mr.reviewers.map((r) => {
            const isApproved = approved.some((a) => a.id === r.id);
            const name = r.id === me?.id ? t("review.reviewer.you", { name: r.name }) : r.name;
            return (
              <div key={r.id} className="check-row">
                <dt>{name}</dt>
                <dd className={isApproved ? "tone-success" : "muted"}>
                  {isApproved ? t("review.reviewer.approved") : t("review.reviewer.waiting")}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
    </aside>
  );
}
