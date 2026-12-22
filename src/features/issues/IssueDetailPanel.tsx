import { BrowserButton } from "../../components/BrowserButton";
import { useIssueRelatedMergeRequests, useMoveIssue, useSession } from "../../api/queries";
import type { Issue } from "../../api/types";
import type { Navigate, Route } from "../../app/routes";
import { Button } from "../../components/Button";
import { Icon } from "../../components/icons/Icon";
import { LabelChip } from "../../components/LabelChip";
import { Markdown } from "../../components/Markdown";
import { formatDate, formatDateTime, formatShortDate, relativeTime } from "../../lib/format";
import { IssueAiPanel } from "./IssueAiPanel";
import { ClaudeCodeButton, ClaudeCodeNotice } from "./IssueClaudeCode";
import { openIssueDraft, useIssueDraft } from "./issueDrafts";
import { isDueSoon, movesFor, projectOf, projectUrl, splitChecklist } from "./issueText";
import { useI18n } from "../../i18n";

interface Props {
  issue: Issue;
  /** Layar tempat panel ini tampil, tujuan kembali dari MR terkait. */
  back: Route;
  navigate: Navigate;
}

export function IssueDetailPanel({ issue, back, navigate }: Props) {
  const me = useSession().data;
  const { t } = useI18n();
  const relatedMrs = useIssueRelatedMergeRequests(issue.projectId, issue.iid);
  const move = useMoveIssue(issue.projectId, issue.iid);
  const moves = movesFor(issue);
  const ai = useIssueDraft(issue.id);

  const { body, items } = splitChecklist(issue.description);
  const doneCount = items.filter((i) => i.done).length;
  const hasDraft = ai != null && ai.draft !== null;
  const isOpen = issue.state === "opened";

  const assignee =
    issue.assignees.length === 0
      ? "–"
      : issue.assignees.map((a) => (a.id === me?.id ? t("common.you") : a.name)).join(", ");

  return (
    <>
      <div className="detail-top">
        <div className="chips detail-path">
          <span className="mono muted">{projectOf(issue).path}</span>
          <span className={isOpen ? "chip chip-state-open" : "chip chip-state-closed"}>
            {isOpen ? t("issues.state.open") : t("issues.state.closed")}
          </span>
          {issue.labels.map((l) => (
            <LabelChip key={l.name} label={l} />
          ))}
        </div>
        <div className="detail-top-actions">
          {!ai && (
            <Button className="btn-with-icon anim-hover" onClick={() => openIssueDraft(issue)}>
              <Icon name="sparkles" size={14} />
              {t("ai.open")}
            </Button>
          )}
          <ClaudeCodeButton issue={issue} />
          <BrowserButton url={issue.webUrl} />
          {moves.map((m) => (
            <Button
              key={m.key}
              variant={m.key === "issues.move.rework" ? undefined : "primary"}
              onClick={() => move.mutate({ add: m.add, remove: m.remove, close: m.close })}
              disabled={move.isPending}
            >
              {move.isPending ? t("issues.move.moving") : t(m.key)}
            </Button>
          ))}
        </div>
      </div>

      {move.error && <p className="error">{String(move.error)}</p>}
      <ClaudeCodeNotice issue={issue} />

      <dl className="detail-facts">
        <div>
          <dt>{t("issues.assignee")}</dt>
          <dd>{assignee}</dd>
        </div>
        <div>
          <dt>{t("issues.milestone")}</dt>
          <dd>{issue.milestone?.title ?? "–"}</dd>
        </div>
        <div>
          <dt>{t("issues.dueLabel")}</dt>
          <dd className={isDueSoon(issue) ? "due-soon" : ""}>
            {issue.dueDate ? formatShortDate(issue.dueDate) : "–"}
          </dd>
        </div>
        <div>
          <dt>{t("issues.linkedMr")}</dt>
          <dd>
            {relatedMrs.data?.length
              ? relatedMrs.data.map((mr) => (
                  <button
                    key={mr.id}
                    className="link mono"
                    onClick={() => navigate({ name: "mr-review", projectId: mr.projectId, iid: mr.iid, back })}
                  >
                    !{mr.iid}
                  </button>
                ))
              : "–"}
          </dd>
        </div>
        <div>
          <dt>{t("common.commentsLabel")}</dt>
          <dd>{issue.userNotesCount}</dd>
        </div>
        <div>
          <dt>{t("common.created")}</dt>
          <dd title={formatDateTime(issue.createdAt)}>{formatDate(issue.createdAt)}</dd>
        </div>
        <div>
          <dt>{t("common.updated")}</dt>
          <dd title={formatDateTime(issue.updatedAt)}>{relativeTime(issue.updatedAt)}</dd>
        </div>
      </dl>

      {ai && <IssueAiPanel issue={issue} session={ai} />}

      {/* Draf sudah memuat isi lengkap, jadi deskripsi lama tidak ditampilkan dua kali. */}
      {!hasDraft && body && (
        <div className="detail-body">
          <Markdown text={body} baseUrl={projectUrl(issue)} />
        </div>
      )}

      {!hasDraft && items.length > 0 && (
        <section className="checklist">
          <h4 className="section-label">
            {t("issues.checklist", { done: doneCount, total: items.length })}
          </h4>
          {items.map((item, i) => (
            <label key={i} className={item.done ? "check check-done" : "check"}>
              <input type="checkbox" checked={item.done} readOnly />
              <Markdown inline text={item.text} baseUrl={projectUrl(issue)} />
            </label>
          ))}
        </section>
      )}
    </>
  );
}
