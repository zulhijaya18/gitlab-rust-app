import { RefreshButton } from "../../components/RefreshButton";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useMemo } from "react";
import { MR_REFRESH_MS, useMergeRequests } from "../../api/queries";
import type { MrScope, MrSummary } from "../../api/types";
import { useSelectedProject } from "../../app/project";
import type { Navigate } from "../../app/routes";
import { Button } from "../../components/Button";
import { FoldRow } from "../../components/FoldRow";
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
  // Tombol MR baru memakai project MR yang terbuka, atau MR teratas.
  const selected = mrs.find((mr) => mr.id === selectedId) ?? mrs[0] ?? null;

  const tabs = [
    { value: "assigned", label: t("tab.assignedToMe"), count: assigned.data?.length },
    { value: "reviewRequested", label: t("mr.tab.reviewRequested"), count: reviewRequested.data?.length },
    { value: "created", label: t("tab.createdByMe"), count: created.data?.length },
    { value: "merged", label: t("mr.tab.merged") },
    // Jumlahnya hanya diambil saat tab dibuka: satu request per project berbintang.
    { value: "all", label: t("mr.tab.all"), count: scope === "all" ? current.data?.length : undefined },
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
            <RefreshButton onClick={() => current.refetch()} disabled={current.isFetching} />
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

      <div className="list-area">
        <section className="list-card">
          {current.isPending && <p className="muted pad">{t("mr.loading")}</p>}
          {current.error && <p className="error pad">{String(current.error)}</p>}
          {current.data && mrs.length === 0 && (
            <p className="muted pad">{scope === "all" && !project && all.length === 0 ? t("mr.emptyAll") : t("mr.empty")}</p>
          )}

          <VirtualList
            items={mrs}
            estimatedRowHeight={37}
            activeKey={selectedId}
            scrollKey={`mr:${scope}:${project?.id ?? "all"}`}
            getKey={(mr) => mr.id}
            renderRow={(mr) => (
              <MrRow
                mr={mr}
                open={mr.id === selectedId}
                onToggle={() => setSelectedId(mr.id === selectedId ? null : mr.id)}
                onReview={() => {
                  setSelectedId(mr.id);
                  openReview(mr);
                }}
              />
            )}
          />
        </section>
      </div>
    </div>
  );
}

interface RowProps {
  mr: MrSummary;
  open: boolean;
  onToggle: () => void;
  onReview: () => void;
}

/** Baris MR: klik untuk membuka detail di bawahnya, klik dua kali untuk review. */
function MrRow({ mr, open, onToggle, onReview }: RowProps) {
  const { t } = useI18n();
  return (
    <FoldRow
      open={open}
      onToggle={onToggle}
      onDoubleClick={onReview}
      title={mr.title}
      badge={mr.draft && <span className="chip chip-draft">{t("mr.draft")}</span>}
      reference={`${shortProject(mr.projectPath)} !${mr.iid}`}
      side={
        <>
          <span className="muted">
            {mr.author?.name ?? t("common.unknown")}, {relativeTime(mr.updatedAt)}
          </span>
          {mr.pipeline && <StatusPill status={mr.pipeline.status} />}
        </>
      }
    >
      <MrPreviewPanel mr={mr} onReview={onReview} />
    </FoldRow>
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
