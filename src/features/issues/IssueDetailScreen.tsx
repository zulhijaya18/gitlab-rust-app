import { useIssue } from "../../api/queries";
import { backLabel, type Navigate, type Route } from "../../app/routes";
import { Button } from "../../components/Button";
import { Icon } from "../../components/icons/Icon";
import { useI18n } from "../../i18n";
import { IssueDetailPanel } from "./IssueDetailPanel";

interface Props {
  route: Extract<Route, { name: "issue-detail" }>;
  navigate: Navigate;
}

/** Satu issue, dibuka dari referensi "#123" di deskripsi atau komentar. */
export function IssueDetailScreen({ route, navigate }: Props) {
  const { t } = useI18n();
  const issue = useIssue(route.projectPath, route.iid);

  return (
    <div className="review">
      <div className="review-topbar">
        <button className="review-back anim-hover" onClick={() => navigate(route.back)}>
          <Icon name="chevron-left" size={16} />
          {backLabel(route.back)}
        </button>
        <span className="mono muted">
          {route.projectPath} #{route.iid}
        </span>
        <div className="review-topbar-actions">
          <Button onClick={() => issue.refetch()} disabled={issue.isFetching}>
            {t("common.refresh")}
          </Button>
        </div>
      </div>

      <div className="review-scroll">
        {issue.isPending && <p className="muted">{t("common.loading")}</p>}
        {issue.error && <p className="error">{String(issue.error)}</p>}
        {issue.data && (
          <section className="review-box issue-detail">
            <h1>{issue.data.title}</h1>
            <IssueDetailPanel issue={issue.data} back={route} navigate={navigate} />
          </section>
        )}
      </div>
    </div>
  );
}
