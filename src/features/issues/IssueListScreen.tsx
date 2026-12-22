import { RefreshButton } from "../../components/RefreshButton";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useMemo } from "react";
import { ISSUES_REFRESH_MS, useIssues } from "../../api/queries";
import type { Issue, IssueScope } from "../../api/types";
import { Button } from "../../components/Button";
import { FoldRow } from "../../components/FoldRow";
import { LabelChip } from "../../components/LabelChip";
import { PageHeader } from "../../components/PageHeader";
import { Tabs } from "../../components/Tabs";
import { VirtualList } from "../../components/VirtualList";
import { formatClock } from "../../lib/format";
import { useSelectedProject } from "../../app/project";
import type { Navigate } from "../../app/routes";
import { useScreenState } from "../../lib/screenState";
import { IssueDetailPanel } from "./IssueDetailPanel";
import { isDueSoon, matchesScope, newIssueUrl, projectOf, scheduleText } from "./issueText";
import { useI18n } from "../../i18n";

type SortKey = "due" | "updated";

export function IssueListScreen({ navigate }: { navigate: Navigate }) {
  const { project } = useSelectedProject();
  const { t } = useI18n();
  // Diingat saat pindah layar lalu kembali.
  const [scope, setScope] = useScreenState<IssueScope>("issues.scope", "assigned");
  const [search, setSearch] = useScreenState("issues.search", "");
  const [label, setLabel] = useScreenState("issues.label", "");
  const [sort, setSort] = useScreenState<SortKey>("issues.sort", "due");
  const [selectedId, setSelectedId] = useScreenState<number | null>("issues.selectedId", null);

  const current = useIssues(scope);
  // Jumlah di tab "Assigned" dan "Created", seperti di desain.
  const assigned = useIssues("assigned");
  const created = useIssues("created");
  const needToDo = useIssues("needToDo");

  const all = useMemo(
    () => (current.data ?? []).filter((i) => matchesScope(i, scope)),
    [scope, current.data],
  );
  const labels = useMemo(
    () => [...new Set(all.flatMap((i) => i.labels.map((l) => l.name)))].sort(),
    [all],
  );
  const issues = useMemo(() => filterAndSort(all, search, label, sort), [all, search, label, sort]);
  // Tombol issue baru memakai project issue yang terbuka, atau issue teratas.
  const selected = issues.find((i) => i.id === selectedId) ?? issues[0] ?? null;

  const tabs = [
    { value: "assigned", label: t("tab.assignedToMe"), count: assigned.data?.filter((i) => matchesScope(i, "assigned")).length },
    { value: "created", label: t("tab.createdByMe"), count: created.data?.length },
    { value: "needToDo", label: t("issues.tab.todo"), count: needToDo.data?.filter((i) => matchesScope(i, "needToDo")).length },
    { value: "closed", label: t("issues.tab.closed") },
  ] as const;

  return (
    <div className="page">
      <PageHeader
        title={project ? t("common.titleInProject", { title: t("issues.title"), project: project.name }) : t("issues.title")}
        subtitle={
          current.dataUpdatedAt
            ? t("common.lastSynced", { time: formatClock(current.dataUpdatedAt), seconds: ISSUES_REFRESH_MS / 1000 })
            : t("common.syncing")
        }
        actions={
          <>
            <RefreshButton onClick={() => current.refetch()} disabled={current.isFetching} />
            <Button
              variant="primary"
              disabled={!project && !selected}
              onClick={() => {
                if (project) openUrl(`${project.webUrl}/-/issues/new`);
                else if (selected) openUrl(newIssueUrl(selected));
              }}
              title={t("issues.newHint")}
            >
              {t("issues.new")}
            </Button>
          </>
        }
      />

      <Tabs tabs={tabs} value={scope} onChange={setScope} />

      <div className="toolbar">
        <input
          className="toolbar-search"
          placeholder={t("issues.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="select">
          <span>{t("issues.filter.label")}</span>
          <select value={label} onChange={(e) => setLabel(e.target.value)}>
            <option value="">{t("issues.filter.any")}</option>
            {labels.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span>{t("issues.sort")}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="due">{t("issues.sort.due")}</option>
            <option value="updated">{t("issues.sort.updated")}</option>
          </select>
        </label>
      </div>

      <div className="list-area">
        <section className="list-card">
          {current.isPending && <p className="muted pad">{t("issues.loading")}</p>}
          {current.error && <p className="error pad">{String(current.error)}</p>}
          {!current.isPending && issues.length === 0 && <p className="muted pad">{t("issues.empty")}</p>}

          <VirtualList
            items={issues}
            estimatedRowHeight={37}
            activeKey={selectedId}
            scrollKey={`issues:${scope}:${project?.id ?? "all"}`}
            getKey={(issue) => issue.id}
            renderRow={(issue) => (
              <IssueRow
                issue={issue}
                open={issue.id === selectedId}
                onToggle={() => setSelectedId(issue.id === selectedId ? null : issue.id)}
                navigate={navigate}
              />
            )}
          />
        </section>
      </div>
    </div>
  );
}

interface RowProps {
  issue: Issue;
  open: boolean;
  onToggle: () => void;
  navigate: Navigate;
}

/** Baris issue: klik untuk membuka detail di bawahnya. */
function IssueRow({ issue, open, onToggle, navigate }: RowProps) {
  return (
    <FoldRow
      open={open}
      onToggle={onToggle}
      title={issue.title}
      reference={`${projectOf(issue).short} #${issue.iid}`}
      side={
        <>
          {/* Saat terbuka, semua label sudah tampil di detail. */}
          {!open && issue.labels.length > 0 && (
            <span className="fold-labels">
              {issue.labels.map((l) => (
                <LabelChip key={l.name} label={l} />
              ))}
            </span>
          )}
          <span className={isDueSoon(issue) ? "due due-soon" : "due"}>{scheduleText(issue)}</span>
        </>
      }
    >
      <IssueDetailPanel issue={issue} back={{ name: "issues" }} navigate={navigate} />
    </FoldRow>
  );
}

function filterAndSort(issues: Issue[], search: string, label: string, sort: SortKey): Issue[] {
  const q = search.trim().toLowerCase().replace(/^#/, "");
  const result = issues.filter(
    (i) =>
      (!label || i.labels.some((l) => l.name === label)) &&
      (!q ||
        i.title.toLowerCase().includes(q) ||
        String(i.iid) === q ||
        i.labels.some((l) => l.name.toLowerCase().includes(q))),
  );
  return result.sort((a, b) =>
    sort === "due"
      ? (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")
      : b.updatedAt.localeCompare(a.updatedAt),
  );
}
