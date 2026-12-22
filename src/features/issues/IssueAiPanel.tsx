import { useMemo } from "react";
import { useAgentModels, useUpdateIssueDescription } from "../../api/queries";
import type { Issue } from "../../api/types";
import { Button } from "../../components/Button";
import { Markdown } from "../../components/Markdown";
import { useI18n } from "../../i18n";
import { useModelChoice } from "../../lib/modelChoice";
import { diffLines } from "../../lib/lineDiff";
import { useSavedFolders } from "../../lib/repoFolder";
import {
  cancelIssueDraft,
  closeIssueDraft,
  patchIssueDraft,
  runIssueDraft,
  type IssueDraft,
} from "./issueDrafts";
import { projectUrl } from "./issueText";

const VIEWS = ["changes", "preview", "edit"] as const;
const SIGN = { same: "", add: "+", del: "−" };

/** Panel "Edit with AI": minta draf, periksa perubahannya, lalu simpan ke GitLab. */
export function IssueAiPanel({ issue, session }: { issue: Issue; session: IssueDraft }) {
  const { t } = useI18n();
  const agentModels = useAgentModels();
  const catalog = agentModels.data;
  const [model, setModel] = useModelChoice(catalog);
  // Folder dipasang dari dropdown project di sidebar.
  const folder = useSavedFolders()[projectUrl(issue)]?.path ?? null;
  const save = useUpdateIssueDescription(issue.projectId, issue.iid);
  const { base, draft, instruction, view, conflict, error } = session;
  const running = session.runId !== null;
  const busy = running || save.isPending;
  // Model default dikirim eksplisit supaya yang dipakai sama dengan yang tertulis di pilihan.
  const start = (text: string) =>
    catalog && runIssueDraft(issue, text, { model: model ?? catalog.defaultModel?.id ?? null, folder });

  const rows = useMemo(() => (draft === null ? [] : diffLines(base, draft)), [base, draft]);
  const changed = rows.some((r) => r.kind !== "same");
  const addsQuickAction = rows.some((r) => r.kind === "add" && /^\s*\/[a-z]/.test(r.text));

  const patch = (next: Partial<IssueDraft>) => patchIssueDraft(issue.id, next);

  async function handleSave() {
    if (draft === null) return;
    patch({ error: null });
    try {
      const latest = await save.mutateAsync({ base, description: draft });
      if (latest === null) closeIssueDraft(issue.id);
      else patch({ base: latest, conflict: true, view: "changes" });
    } catch (e) {
      patch({ error: String(e) });
    }
  }

  return (
    <section className="ai-panel" aria-label={t("ai.open")}>
      {running ? (
        <div className="ai-row" role="status">
          <span className="muted">{t("ai.running")}</span>
          {session.activity && (
            <span className="ai-note ai-activity">
              {"read" in session.activity
                ? t("ai.activity.read", { file: session.activity.read })
                : t("ai.activity.search", { pattern: session.activity.search })}
            </span>
          )}
          <span className="ai-spacer" />
          <Button onClick={() => cancelIssueDraft(issue.id)}>{t("common.cancel")}</Button>
        </div>
      ) : (
        <>
          <div className="ai-row">
            {catalog ? (
              <>
                <label className="select">
                  <span>{t("ai.model")}</span>
                  <select value={model ?? ""} disabled={busy} onChange={(e) => setModel(e.target.value || null)}>
                    <option value="">
                      {catalog.defaultModel
                        ? t("ai.defaultModelNamed", { model: catalog.defaultModel.name })
                        : t("ai.defaultModel")}
                    </option>
                    {catalog.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="ai-note">{t(folder ? "ai.privacyCode" : "ai.privacy")}</span>
              </>
            ) : (
              <span className="ai-note">
                {agentModels.error ? String(agentModels.error) : t(agentModels.isPending ? "common.loading" : "ai.noAgent")}
              </span>
            )}
          </div>
          <form
            className="ai-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (instruction.trim() && !busy) start(instruction.trim());
            }}
          >
            <input
              aria-label={t(draft === null ? "ai.placeholder" : "ai.revise")}
              placeholder={t(draft === null ? "ai.placeholder" : "ai.revise")}
              value={instruction}
              onChange={(e) => patch({ instruction: e.target.value })}
            />
            <Button type="submit" disabled={busy || !catalog || !instruction.trim()}>
              {t(draft === null ? "ai.create" : "ai.reviseButton")}
            </Button>
            {draft === null && (
              <Button type="button" onClick={() => closeIssueDraft(issue.id)}>
                {t("common.cancel")}
              </Button>
            )}
          </form>
        </>
      )}

      {error && <p className="error">{error}</p>}
      {conflict && <p className="ai-warning">{t("ai.conflict")}</p>}

      {draft !== null && (
        <>
          <div className="ai-row">
            {VIEWS.map((v) => (
              <Button key={v} className="ai-view" aria-pressed={view === v} onClick={() => patch({ view: v })}>
                {t(`ai.${v}`)}
              </Button>
            ))}
          </div>

          <div className="ai-content">
            {view === "changes" && !changed && <p className="muted pad">{t("ai.noChanges")}</p>}
            {view === "changes" && changed && (
              <div className="ai-diff">
                {rows.map((row, i) => (
                  <div key={i} className={`ai-diff-line diff-line-${row.kind}`}>
                    <span className="diff-sign">{SIGN[row.kind]}</span>
                    <span>{row.text}</span>
                  </div>
                ))}
              </div>
            )}
            {view === "preview" && (
              <div className="ai-preview">
                <Markdown text={draft} baseUrl={projectUrl(issue)} />
              </div>
            )}
            {view === "edit" && (
              <textarea
                className="ai-editor"
                aria-label={t("ai.edit")}
                value={draft}
                disabled={busy}
                onChange={(e) => patch({ draft: e.target.value })}
              />
            )}
          </div>

          {session.unverified.length > 0 && (
            <div className="ai-sources">
              <span className="ai-warning-title">{t("ai.unverified")}</span>
              <ul>
                {session.unverified.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          {session.files.length > 0 && (
            <details className="ai-sources">
              <summary>{t("ai.filesRead", { count: session.files.length })}</summary>
              <ul className="mono">
                {session.files.map((file) => (
                  <li key={file}>{file}</li>
                ))}
              </ul>
            </details>
          )}
          {addsQuickAction && <p className="ai-warning">{t("ai.quickAction")}</p>}
          <div className="ai-row">
            <span className="ai-note">{t("ai.unsaved")}</span>
            <span className="ai-spacer" />
            <Button disabled={save.isPending} onClick={() => closeIssueDraft(issue.id)}>
              {t("ai.discard")}
            </Button>
            <Button variant="primary" disabled={busy || !changed} onClick={handleSave}>
              {t(save.isPending ? "ai.saving" : "ai.save")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
