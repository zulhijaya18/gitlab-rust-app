import { useState } from "react";
import { usePipelineJobs, usePipelines } from "../../api/queries";
import type { Job, Pipeline } from "../../api/types";
import { StatusPill } from "../../components/StatusPill";
import { VirtualList } from "../../components/VirtualList";
import { formatDuration, relativeTime } from "../../lib/format";
import { JobLogPanel } from "./JobLogPanel";
import { useI18n } from "../../i18n";

const PROJECT_KEY = "pipelines.projectId";

/** Pipeline satu project. Pemilihan project yang di-pin masuk roadmap 0.3. */
export function PipelineListScreen() {
  const [projectId, setProjectId] = useState<number | null>(() => {
    const saved = Number(localStorage.getItem(PROJECT_KEY));
    return saved > 0 ? saved : null;
  });
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const { t } = useI18n();
  const [job, setJob] = useState<Job | null>(null);

  const pipelines = usePipelines(projectId);
  const jobs = usePipelineJobs(projectId ?? 0, pipeline?.id ?? null);

  function changeProject(value: string) {
    const id = Number(value);
    setProjectId(id > 0 ? id : null);
    setPipeline(null);
    setJob(null);
    if (id > 0) localStorage.setItem(PROJECT_KEY, String(id));
  }

  return (
    <div className="split">
      <section className="list-pane">
        <header className="screen-header">
          <h2>{t("pipelines.title")}</h2>
          <label className="field-inline">
            <span className="muted">{t("pipelines.projectId")}</span>
            <input
              type="number"
              defaultValue={projectId ?? ""}
              onBlur={(e) => changeProject(e.target.value)}
            />
          </label>
        </header>

        {projectId === null && <p className="muted pad">{t("pipelines.enterProject")}</p>}
        {pipelines.error && <p className="error pad">{String(pipelines.error)}</p>}

        <VirtualList
          items={pipelines.data ?? []}
          estimatedRowHeight={48}
          getKey={(p) => p.id}
          renderRow={(p) => (
            <button
              className={pipeline?.id === p.id ? "row row-active" : "row"}
              onClick={() => {
                setPipeline(p);
                setJob(null);
              }}
            >
              <span className="row-title">
                <StatusPill status={p.status} /> <span className="mono">#{p.id}</span> {p.gitRef}
              </span>
              <span className="row-meta muted">
                {p.sha.slice(0, 8)} · {relativeTime(p.updatedAt)}
              </span>
            </button>
          )}
        />
      </section>

      {pipeline && projectId !== null && (
        <aside className="detail-pane">
          <h3>{t("pipelines.jobs", { id: pipeline.id })}</h3>
          {jobs.isPending && <p className="muted">{t("common.loading")}</p>}
          {jobs.data?.map((j) => (
            <button
              key={j.id}
              className={job?.id === j.id ? "row row-active" : "row"}
              onClick={() => setJob(j)}
            >
              <span className="row-title">
                <StatusPill status={j.status} /> {j.name}
              </span>
              <span className="row-meta muted">
                {j.stage} · {formatDuration(j.duration)}
              </span>
            </button>
          ))}
          {job && <JobLogPanel projectId={projectId} job={job} />}
        </aside>
      )}
    </div>
  );
}
