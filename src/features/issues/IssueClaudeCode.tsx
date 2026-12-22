import type { Issue } from "../../api/types";
import { Button } from "../../components/Button";
import { Icon } from "../../components/icons/Icon";
import { useI18n } from "../../i18n";
import { usePickFolder, useSavedFolders } from "../../lib/repoFolder";
import { continueIssueSession, showSessionError, startIssueSession, useIssueSession } from "./issueSession";
import { projectOf, projectUrl } from "./issueText";

/** Buat sesi baru. Kalau project belum punya folder, minta folder dulu. */
function useStartSession(issue: Issue) {
  const { t } = useI18n();
  const folder = useSavedFolders()[projectUrl(issue)];
  const { pick } = usePickFolder();

  async function start() {
    if (folder) return startIssueSession(issue, folder.path);
    showSessionError(issue, null);
    const project = projectOf(issue).path;
    const picked = await pick(projectUrl(issue), project, (error) => showSessionError(issue, error));
    if (!picked) return;
    // Berhenti dulu supaya sesi tidak dibuat di repo yang salah; klik berikutnya melanjutkan.
    if (!picked.matchesProject) return showSessionError(issue, t("ai.folderMismatch", { project }));
    return startIssueSession(issue, picked.path);
  }

  return { start, hasFolder: folder !== undefined };
}

/** Buka sesi kerja issue ini di Claude Desktop. Satu issue memakai satu sesi. */
export function ClaudeCodeButton({ issue }: { issue: Issue }) {
  const { t } = useI18n();
  const { id, busy } = useIssueSession(issue);
  const { start, hasFolder } = useStartSession(issue);
  return (
    <Button
      className="btn-with-icon anim-hover"
      disabled={busy !== null}
      title={t(id ? "session.hintContinue" : hasFolder ? "session.hint" : "session.hintFolder")}
      onClick={() => (id ? continueIssueSession(issue, id) : start())}
    >
      <Icon name="terminal" size={14} />
      {t(busy ? `session.${busy}` : "session.open")}
    </Button>
  );
}

/** Error, atau tawaran sesi baru kalau sesi lama sudah dihapus. */
export function ClaudeCodeNotice({ issue }: { issue: Issue }) {
  const { t } = useI18n();
  const { missing, error } = useIssueSession(issue);
  const { start } = useStartSession(issue);
  if (error) return <p className="error">{error}</p>;
  if (!missing) return null;
  return (
    <p className="muted">
      {t("session.missing")}{" "}
      <button className="link" onClick={start}>
        {t("session.restart")}
      </button>
    </p>
  );
}
