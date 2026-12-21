import { openUrl } from "@tauri-apps/plugin-opener";
import { useIssueRelatedMergeRequests, useMoveIssue, useSession } from "../../api/queries";
import type { Issue } from "../../api/types";
import type { Navigate } from "../../app/routes";
import { Button } from "../../components/Button";
import { LabelChip } from "../../components/LabelChip";
import { Markdown } from "../../components/Markdown";
import { formatShortDate } from "../../lib/format";
import { isDueSoon, movesFor, projectOf, projectUrl, splitChecklist } from "./issueText";
import { useI18n } from "../../i18n";

export function IssueDetailPanel({ issue, navigate }: { issue: Issue; navigate: Navigate }) {
  const me = useSession().data;
  const { t } = useI18n();
  const relatedMrs = useIssueRelatedMergeRequests(issue.projectId, issue.iid);
  const move = useMoveIssue(issue.projectId, issue.iid);
  const moves = movesFor(issue);

  const { body, items } = splitChecklist(issue.description);
  const doneCount = items.filter((i) => i.done).length;
  const isOpen = issue.state === "opened";

  const assignee =
    issue.assignees.length === 0
      ? "–"
      : issue.assignees.map((a) => (a.id === me?.id ? t("common.you") : a.name)).join(", ");

  return (
    <aside className="detail-card">
      <p className="mono muted">
        {projectOf(issue).path} #{issue.iid}
      </p>
      <h2 className="detail-title">{issue.title}</h2>

      <div className="chips">
        <span className={isOpen ? "chip chip-state-open" : "chip chip-state-closed"}>
          {isOpen ? t("issues.state.open") : t("issues.state.closed")}
        </span>
        {issue.labels.map((l) => (
          <LabelChip key={l.name} label={l} />
        ))}
      </div>

      {body && (
        <div className="detail-body">
          <Markdown text={body} baseUrl={projectUrl(issue)} />
        </div>
      )}

      {items.length > 0 && (
        <section className="checklist">
          <h4 className="section-label">
            {t("issues.checklist", { done: doneCount, total: items.length })}
          </h4>
          {items.map((item, i) => (
            <label key={i} className={item.done ? "check check-done" : "check"}>
              <input type="checkbox" checked={item.done} readOnly />
              <span>{item.text}</span>
            </label>
          ))}
        </section>
      )}

      <dl className="meta-list">
        <dt>{t("issues.assignee")}</dt>
        <dd>{assignee}</dd>
        <dt>{t("issues.milestone")}</dt>
        <dd>{issue.milestone?.title ?? "–"}</dd>
        <dt>{t("issues.dueLabel")}</dt>
        <dd className={isDueSoon(issue) ? "due-soon" : ""}>
          {issue.dueDate ? formatShortDate(issue.dueDate) : "–"}
        </dd>
        <dt>{t("issues.linkedMr")}</dt>
        <dd>
          {relatedMrs.data?.length
            ? relatedMrs.data.map((mr) => (
                <button
                  key={mr.id}
                  className="link mono"
                  onClick={() => navigate({ name: "mr-review", projectId: mr.projectId, iid: mr.iid, from: "issues" })}
                >
                  !{mr.iid}
                </button>
              ))
            : "–"}
        </dd>
      </dl>

      {move.error && <p className="error">{String(move.error)}</p>}

      <div className="detail-actions">
        {moves.map((m) => (
          <Button
            key={m.key}
            className="detail-actions-wide"
            variant={m.key === "issues.move.rework" ? undefined : "primary"}
            onClick={() => move.mutate({ add: m.add, remove: m.remove, close: m.close })}
            disabled={move.isPending}
          >
            {move.isPending ? t("issues.move.moving") : t(m.key)}
          </Button>
        ))}
        <Button className="detail-actions-wide" onClick={() => openUrl(issue.webUrl)}>
          {t("common.openInBrowser")}
        </Button>
      </div>
    </aside>
  );
}
