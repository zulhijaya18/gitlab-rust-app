import { useJobLog, useRetryJob } from "../../api/queries";
import type { Job } from "../../api/types";
import { Button } from "../../components/Button";
import { useI18n } from "../../i18n";

// Kode warna ANSI dari runner GitLab dibuang supaya log mudah dibaca.
const ANSI = /\u001b\[[0-9;]*m/g;

export function JobLogPanel({ projectId, job }: { projectId: number; job: Job }) {
  const { t } = useI18n();
  const log = useJobLog(projectId, job.id);
  const retry = useRetryJob(projectId);

  return (
    <div className="job-log">
      <header className="screen-header">
        <h3>{job.name}</h3>
        <Button onClick={() => retry.mutate(job.id)} disabled={retry.isPending}>
          {t("common.retry")}
        </Button>
      </header>
      {retry.error && <p className="error">{String(retry.error)}</p>}
      {log.isPending && <p className="muted">{t("pipelines.loadingLog")}</p>}
      {log.error && <p className="error">{String(log.error)}</p>}
      {log.data !== undefined && <pre className="log mono">{log.data.replace(ANSI, "")}</pre>}
    </div>
  );
}
