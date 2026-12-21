import { openUrl } from "@tauri-apps/plugin-opener";
import { useMemo } from "react";
import { MR_REFRESH_MS, useMergeRequests } from "../../api/queries";
import type { MrScope, MrSummary } from "../../api/types";
import { useSelectedProject } from "../../app/project";
import type { Navigate } from "../../app/routes";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { StatusPill } from "../../components/StatusPill";
import { Tabs } from "../../components/Tabs";
import { VirtualList } from "../../components/VirtualList";
import { formatClock, relativeTime } from "../../lib/format";
import { useScreenState } from "../../lib/screenState";
import { MrPreviewPanel } from "./MrPreviewPanel";
import { useI18n } from "../../i18n";

type DraftFilter = "all" | "ready" | "draft";

export function MrListScreen({ navigate }: { navigate: Navigate }) {
  // Diingat saat pindah ke review lalu kembali.
  const [scope, setScope] = useScreenState<MrScope>("mr.scope", "assigned");
  const [search, setSearch] = useScreenState("mr.search", "");
  const [draft, setDraft] = useScreenState<DraftFilter>("mr.draft", "all");
  const [selectedId, setSelectedId] = useScreenState<number | null>("mr.selectedId", null);

  const { t } = useI18n();
  const current = useMergeRequests(scope);
  // Jumlah di tab, seperti di desain.
  const assigned = useMergeRequests("assigned");
  const reviewRequested = useMergeRequests("reviewRequested");
  const created = useMergeRequests("created");

  const all = current.data ?? [];
  const { project } = useSelectedProject();
  const mrs = useMemo(() => filter(all, search, draft), [all, search, draft]);
  const selected = mrs.find((mr) => mr.id === selectedId) ?? mrs[0] ?? null;

  const tabs = [
    { value: "assigned", label: t("tab.assignedToMe"), count: assigned.data?.length },
    { value: "reviewRequested", label: t("mr.tab.reviewRequested"), count: reviewRequested.data?.length },
    { value: "created", label: t("tab.createdByMe"), count: created.data?.length },
    { value: "merged", label: t("mr.tab.merged") },
  ] as const;

  const openReview = (mr: MrSummary) => navigate({ name: "mr-review", projectId: mr.projectId, iid: mr.iid });

  return (
    <div className="page">
      <PageHeader
        title={project ? t("common.titleInProject", { title: t("mr.title"), project: project.name }) : t("mr.title")}
        subtitle={
          current.dataUpdatedAt
            ? t("common.lastSynced", { time: formatClock(current.dataUpdatedAt), seconds: MR_REFRESH_MS / 1000 })
            : t("common.syncing")
        }
        actions={
          <>
            <Button onClick={() => current.refetch()} disabled={current.isFetching}>
              {t("common.refresh")}
            </Button>
            <Button
              variant="primary"
              disabled={!project && !selected}
              onClick={() => {
                const base = project?.webUrl ?? selected?.projectUrl;
                if (base) openUrl(`${base}/-/merge_requests/new`);
              }}
              title={t("mr.newHint")}
            >
              {t("mr.new")}
            </Button>
          </>
        }
      />

      <Tabs tabs={tabs} value={scope} onChange={setScope} />

      <div className="toolbar">
        <input
          className="toolbar-search"
          placeholder={t("mr.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="select">
          <span>{t("mr.filter.state")}</span>
          <select value={draft} onChange={(e) => setDraft(e.target.value as DraftFilter)}>
            <option value="all">{scope === "merged" ? t("mr.filter.merged") : t("mr.filter.open")}</option>
            <option value="ready">{t("mr.filter.ready")}</option>
            <option value="draft">{t("mr.filter.draft")}</option>
          </select>
        </label>
      </div>

      <div className={selected ? "page-split" : "page-split page-split-single"}>
        <section className="list-card">
          {current.isPending && <p className="muted pad">{t("mr.loading")}</p>}
          {current.error && <p className="error pad">{String(current.error)}</p>}
          {!current.isPending && mrs.length === 0 && <p className="muted pad">{t("mr.empty")}</p>}

          <VirtualList
            items={mrs}
            rowHeight={78}
            scrollKey={`mr:${scope}:${project?.id ?? "all"}`}
            getKey={(mr) => mr.id}
            renderRow={(mr) => (
              <MrRow
                mr={mr}
                active={mr.id === selected?.id}
                onSelect={() => setSelectedId(mr.id)}
                onOpen={() => openReview(mr)}
              />
            )}
          />
        </section>

        {selected && <MrPreviewPanel key={selected.id} mr={selected} onReview={() => openReview(selected)} />}
      </div>
    </div>
  );
}

interface RowProps {
  mr: MrSummary;
  active: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

function MrRow({ mr, active, onSelect, onOpen }: RowProps) {
  const { t } = useI18n();
  const reviewerCount = mr.reviewers.length;
  return (
    <button className={active ? "issue-row row-active" : "issue-row"} onClick={onSelect} onDoubleClick={onOpen}>
      <div className="issue-row-main">
        <span className="issue-row-title">
          {mr.title}
          {mr.draft && <span className="chip chip-draft">{t("mr.draft")}</span>}
        </span>
        <span className="mr-row-meta mono muted">
          {shortProject(mr.projectPath)} !{mr.iid}
          <span className="mr-branch">
            {mr.sourceBranch} → {mr.targetBranch}
          </span>
        </span>
        <span className="mr-row-author muted">
          {mr.author?.name ?? t("common.unknown")}, {relativeTime(mr.updatedAt)}
        </span>
      </div>
      <div className="mr-row-side">
        {mr.pipeline ? <StatusPill status={mr.pipeline.status} /> : <span className="muted">{t("mr.noPipeline")}</span>}
        <span className="muted">{t("common.comments", { count: mr.userNotesCount })}</span>
        <span className="muted">
          {t("mr.approvedCount", { approved: mr.approvals, total: Math.max(reviewerCount, mr.approvals) })}
        </span>
      </div>
    </button>
  );
}

/** "platform/web-app" -> "web-app". */
export function shortProject(path: string): string {
  return path.split("/").pop() ?? path;
}

function filter(mrs: MrSummary[], search: string, draft: DraftFilter): MrSummary[] {
  const q = search.trim().toLowerCase().replace(/^!/, "");
  return mrs.filter(
    (mr) =>
      (draft === "all" || (draft === "draft") === mr.draft) &&
      (!q ||
        mr.title.toLowerCase().includes(q) ||
        String(mr.iid) === q ||
        mr.sourceBranch.toLowerCase().includes(q) ||
        mr.targetBranch.toLowerCase().includes(q) ||
        mr.author?.name.toLowerCase().includes(q) ||
        mr.author?.username.toLowerCase().includes(q)),
  );
}
