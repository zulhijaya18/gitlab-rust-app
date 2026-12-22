import { BrowserButton } from "../../components/BrowserButton";
import { RefreshButton } from "../../components/RefreshButton";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  useApproveMergeRequest,
  useMergeMergeRequest,
  useMergeRequest,
  useMergeRequestApprovals,
  useMergeRequestCommits,
  useMergeRequestDiffs,
  useMergeRequestDiscussions,
  useMergeRequestPipelines,
  usePipelineJobs,
  useRefreshMergeRequest,
  useSession,
} from "../../api/queries";
import type { Approvals, Finding, MergeRequest } from "../../api/types";
import { backLabel, type Navigate, type Route } from "../../app/routes";
import { Button } from "../../components/Button";
import { Icon } from "../../components/icons/Icon";
import { Markdown } from "../../components/Markdown";
import { StatusPill, statusLabel, toneOf } from "../../components/StatusPill";
import { Tabs } from "../../components/Tabs";
import { useI18n } from "../../i18n";
import { relativeTime } from "../../lib/format";
import { useScreenState } from "../../lib/screenState";
import { placeThreads } from "./diffLines";
import { DiffFile } from "./DiffFile";
import { AiReviewTab } from "./AiReviewTab";
import { useMrReview } from "./mrReviews";
import { ReviewSidebar } from "./ReviewSidebar";
import { ThreadCard } from "./ThreadCard";

type ReviewTab = "overview" | "files" | "ai" | "commits" | "pipelines";

interface Props {
  projectId: number;
  iid: number;
  /** Layar asal, supaya tombol kembali pulang ke sana. */
  back?: Route;
  navigate: Navigate;
}

export function MrReviewScreen({ projectId, iid, back = { name: "merge-requests" }, navigate }: Props) {
  const { t } = useI18n();
  const me = useSession().data;
  const mr = useMergeRequest(projectId, iid);
  const diffs = useMergeRequestDiffs(projectId, iid);
  const discussions = useMergeRequestDiscussions(projectId, iid);
  const approvals = useMergeRequestApprovals(projectId, iid);
  const commits = useMergeRequestCommits(projectId, iid);
  const pipelines = useMergeRequestPipelines(projectId, iid);
  const jobs = usePipelineJobs(projectId, mr.data?.headPipeline?.id ?? null);
  const { refresh, isRefreshing } = useRefreshMergeRequest(projectId, iid, mr.data?.headPipeline?.id ?? null);
  const [tab, setTab] = useScreenState<ReviewTab>(`review.tab:${projectId}:${iid}`, "files");
  const aiReview = useMrReview(projectId, iid);
  /** Temuan yang sedang ditunjukkan di diff. */
  const [shown, setShown] = useState<Finding | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Posisi gulir tab AI review yang dipulihkan saat kembali dari diff. */
  const returnTo = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (tab !== "ai" || returnTo.current === null) return;
    scrollRef.current?.scrollTo({ top: returnTo.current });
    returnTo.current = null;
  }, [tab]);


  // Thread sistem (mis. "added 1 commit") tidak ditampilkan.
  const threads = useMemo(
    () => (discussions.data ?? []).filter((d) => d.notes.some((n) => !n.system)),
    [discussions.data],
  );
  const { parsed, unplaced } = useMemo(() => placeThreads(diffs.data ?? [], threads), [diffs.data, threads]);
  // Thread umum (tanpa posisi diff) dan thread diff yang barisnya sudah tidak ada.
  const generalThreads = useMemo(
    () => [...threads.filter((d) => !d.notes[0]?.position), ...unplaced],
    [threads, unplaced],
  );
  const projectUrl = mr.data?.webUrl.replace(/\/-\/merge_requests\/\d+$/, "");

  const tabs = [
    { value: "overview", label: t("review.tab.overview"), count: generalThreads.length || undefined },
    { value: "files", label: t("review.tab.files"), count: diffs.data?.length },
    { value: "ai", label: t("review.tab.ai"), count: aiReview.result?.findings.length },
    { value: "commits", label: t("review.tab.commits"), count: commits.data?.length },
    { value: "pipelines", label: t("review.tab.pipelines"), count: pipelines.data?.length },
  ] as const;

  function showInDiff(finding: Finding) {
    returnTo.current = scrollRef.current?.scrollTop ?? 0;
    setShown(finding);
    setTab("files");
  }

  function backToFindings() {
    setShown(null);
    setTab("ai");
  }

  function changeTab(next: ReviewTab) {
    if (next === tab) return;
    // Pindah ke tab lain berarti selesai melihat temuan; ke AI review tetap memulihkan posisinya.
    if (next !== "ai") returnTo.current = null;
    setShown(null);
    setTab(next);
  }

  return (
    <div className="review">
      <div className="review-topbar">
        <button className="review-back anim-hover" onClick={shown ? backToFindings : () => navigate(back)}>
          <Icon name="chevron-left" size={16} />
          {shown ? t("review.tab.ai") : backLabel(back)}
        </button>
        <span className="mono muted">
          {mr.data ? `${projectUrl?.split("/").slice(3).join("/")} !${iid}` : `!${iid}`}
        </span>
        <div className="review-topbar-actions">
          <RefreshButton onClick={refresh} disabled={isRefreshing} />
          {mr.data && <BrowserButton url={mr.data.webUrl} />}
        </div>
      </div>

      <div className="review-scroll" ref={scrollRef}>
        {mr.error && <p className="error">{String(mr.error)}</p>}

        {mr.data && (
          <ReviewHeader
            mr={mr.data}
            approvals={approvals.data}
            approvedByMe={Boolean(approvals.data?.approvedBy.some((u) => u.id === me?.id))}
          />
        )}

        <Tabs tabs={tabs} value={tab} onChange={changeTab} />

        <div className="review-grid">
          <main className="review-main">
            {tab === "overview" && (
              <>
                <section className="review-box">
                  {mr.data?.description ? (
                    <Markdown text={mr.data.description} baseUrl={projectUrl} />
                  ) : (
                    <p className="muted">{t("review.noDescription")}</p>
                  )}
                </section>
                {generalThreads.length > 0 && <h4 className="section-label">{t("review.generalThreads")}</h4>}
                {generalThreads.map((d) => (
                  <ThreadCard key={d.id} discussion={d} projectId={projectId} iid={iid} projectUrl={projectUrl} />
                ))}
              </>
            )}

            {tab === "files" && (
              <>
                {diffs.isPending && <p className="muted">{t("review.loadingDiff")}</p>}
                {diffs.error && <p className="error">{String(diffs.error)}</p>}
                {parsed.map((p) => (
                  <DiffFile
                    key={p.file.newPath}
                    parsed={p}
                    projectId={projectId}
                    iid={iid}
                    projectUrl={projectUrl}
                    target={shown?.file === p.file.newPath ? shown.line : undefined}
                  />
                ))}
              </>
            )}

            {tab === "ai" && mr.data && (
              <AiReviewTab
                mr={mr.data}
                projectUrl={projectUrl ?? ""}
                files={parsed}
                onShow={showInDiff}
              />
            )}

            {tab === "commits" && (
              <section className="list-card">
                {commits.isPending && <p className="muted pad">{t("common.loading")}</p>}
                {commits.data?.length === 0 && <p className="muted pad">{t("review.noCommits")}</p>}
                {commits.data?.map((c) => (
                  <button key={c.id} className="simple-row" onClick={() => openUrl(c.webUrl)}>
                    <span className="simple-row-title">{c.title}</span>
                    <span className="muted">
                      <span className="mono">{c.shortId}</span> · {c.authorName} · {relativeTime(c.createdAt)}
                    </span>
                  </button>
                ))}
              </section>
            )}

            {tab === "pipelines" && (
              <section className="list-card">
                {pipelines.isPending && <p className="muted pad">{t("common.loading")}</p>}
                {pipelines.data?.length === 0 && <p className="muted pad">{t("review.noPipelines")}</p>}
                {pipelines.data?.map((p) => (
                  <button key={p.id} className="simple-row" onClick={() => openUrl(p.webUrl)}>
                    <span className="simple-row-title">
                      <StatusPill status={p.status} /> <span className="mono">#{p.id}</span> {p.gitRef}
                    </span>
                    <span className="muted">
                      <span className="mono">{p.sha.slice(0, 8)}</span> · {relativeTime(p.updatedAt)}
                    </span>
                  </button>
                ))}
              </section>
            )}
          </main>

          {mr.data && (
            <ReviewSidebar
              mr={mr.data}
              approvals={approvals.data}
              jobs={jobs.data}
              discussions={threads}
              me={me}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface HeaderProps {
  mr: MergeRequest;
  approvals: Approvals | undefined;
  approvedByMe: boolean;
}

/** Judul, status, branch, dan tombol aksi (approve, minta perubahan, merge). */
function ReviewHeader({ mr, approvals, approvedByMe }: HeaderProps) {
  const { t } = useI18n();
  const approve = useApproveMergeRequest(mr.projectId, mr.iid);
  const merge = useMergeMergeRequest(mr.projectId, mr.iid);
  const [confirmMerge, setConfirmMerge] = useState(false);

  // Tombol merge perlu diklik dua kali; konfirmasi batal sendiri setelah 4 detik.
  useEffect(() => {
    if (!confirmMerge) return;
    const timer = setTimeout(() => setConfirmMerge(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmMerge]);

  const isOpen = mr.state === "opened";
  const approvalsLeft =
    approvals?.approvalsLeft ??
    (approvals?.approvalsRequired ? Math.max(0, approvals.approvalsRequired - approvals.approvedBy.length) : 0);
  const mergeable = mr.detailedMergeStatus ? mr.detailedMergeStatus === "mergeable" : !mr.hasConflicts;
  const mergeHint = mergeable
    ? undefined
    : t("review.notMergeable", { reason: (mr.detailedMergeStatus ?? "conflict").replace(/_/g, " ") });

  function onMerge() {
    if (!confirmMerge) return setConfirmMerge(true);
    setConfirmMerge(false);
    merge.mutate();
  }

  return (
    <header className="review-header">
      <div className="review-heading">
        <h1>{mr.title}</h1>
        <div className="review-meta">
          <span className={isOpen ? "chip chip-state-open" : "chip chip-state-closed"}>{statusLabel(mr.state)}</span>
          {mr.draft && <span className="chip">{t("mr.draft")}</span>}
          {mr.headPipeline && (
            <span className={`pill pill-${toneOf(mr.headPipeline.status)}`}>
              {t("review.pipeline", { status: statusLabel(mr.headPipeline.status).toLowerCase() })}
            </span>
          )}
          <span className="mono">
            {mr.sourceBranch} → {mr.targetBranch}
          </span>
          <span className="muted">
            {t("review.byAuthor", { name: mr.author.name, time: relativeTime(mr.createdAt ?? mr.updatedAt) })}
          </span>
        </div>
      </div>

      {isOpen && (
        <div className="review-actions">
          <Button variant="primary" onClick={() => approve.mutate()} disabled={approve.isPending || approvedByMe}>
            {approvedByMe ? t("common.approved") : approve.isPending ? t("common.approving") : t("common.approve")}
          </Button>
          <Button onClick={() => openUrl(mr.webUrl)} title={t("review.requestChangesHint")}>
            {t("review.requestChanges")}
          </Button>
          <Button
            variant={confirmMerge ? "danger" : "ghost"}
            onClick={onMerge}
            disabled={!mergeable || merge.isPending}
            title={mergeHint}
          >
            {merge.isPending
              ? t("review.merging")
              : confirmMerge
                ? t("review.mergeConfirm")
                : approvalsLeft > 0
                  ? t("review.mergeNeeds", { count: approvalsLeft })
                  : t("review.merge")}
          </Button>
        </div>
      )}
      {(approve.error || merge.error) && <p className="error">{String(approve.error ?? merge.error)}</p>}
    </header>
  );
}
