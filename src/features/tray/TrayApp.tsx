import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useIssues, useSession } from "../../api/queries";
import type { Issue, IssueScope } from "../../api/types";
import { ProjectProvider, useSelectedProject } from "../../app/project";
import type { Route } from "../../app/routes";
import { Icon } from "../../components/icons/Icon";
import { Logo } from "../../components/Logo";
import { getLocale, useI18n } from "../../i18n";
import { applyTheme, getTheme } from "../../lib/theme";
import { isDueSoon, matchesScope, projectOf, scheduleText } from "../issues/issueText";

/** Rute yang dikirim ke jendela utama. `issueId` + `scope` memilih issue di layar Issues. */
type ExternalRoute = Route | { name: "issues"; issueId: number; scope: IssueScope };

function openInMain(route?: ExternalRoute) {
  invoke("open_in_main", { route: route ?? null });
}

/**
 * Isi mini window di bawah icon menu bar macOS: daftar issue "need to do",
 * sesuai project aktif di jendela utama.
 */
export function TrayApp() {
  const { t, locale, setLocale } = useI18n();
  const client = useQueryClient();
  const session = useSession();

  // Setiap kali dibuka: samakan tema/bahasa dengan jendela utama dan muat ulang data.
  useEffect(() => {
    const unlisten = listen("tray-opened", () => {
      applyTheme(getTheme());
      const saved = localStorage.getItem("locale");
      if ((saved === "en" || saved === "id") && saved !== getLocale()) setLocale(saved);
      client.invalidateQueries();
    });
    return () => {
      unlisten.then((stop) => stop());
    };
  }, [client, setLocale, locale]);

  return (
    <div className="tray">
      <header className="tray-header">
        <Logo subtitle={session.data ? hostOf(session.data.webUrl) : undefined} />
      </header>

      <div className="tray-body">
        {session.isPending && <p className="muted tray-note">{t("common.loading")}</p>}
        {!session.isPending && !session.data && <p className="muted tray-note">{t("tray.notConnected")}</p>}
        {session.data && (
          <ProjectProvider>
            <TraySections />
          </ProjectProvider>
        )}
      </div>

      <footer className="tray-footer">
        <button className="tray-open" onClick={() => openInMain()}>
          {t("tray.open")}
        </button>
        <button
          className="icon-button anim-hover"
          onClick={() => invoke("quit_app")}
          title={t("tray.quit")}
          aria-label={t("tray.quit")}
        >
          <Icon name="log-out" size={16} />
        </button>
      </footer>
    </div>
  );
}

/** Daftar issue "need to do" (sama dengan tab Todo di layar Issues). */
function TraySections() {
  const { t } = useI18n();
  const { project } = useSelectedProject();
  const query = useIssues("needToDo");
  const issues = (query.data ?? []).filter((issue) => matchesScope(issue, "needToDo"));

  return (
    <>
      {project && <p className="tray-project mono muted">{project.pathWithNamespace}</p>}
      <h4 className="section-label tray-heading">
        {t("issues.tab.todo")} {query.data && <span className="tab-count">{issues.length}</span>}
      </h4>
      {query.isPending && <p className="muted tray-note">{t("common.loading")}</p>}
      {query.error ? <p className="error tray-note">{String(query.error)}</p> : null}
      {query.data && issues.length === 0 && <p className="muted tray-note">{t("tray.allClear")}</p>}
      {issues.map((issue) => (
        <IssueRow key={issue.id} issue={issue} />
      ))}
    </>
  );
}

function IssueRow({ issue }: { issue: Issue }) {
  return (
    <button className="tray-row" onClick={() => openInMain({ name: "issues", issueId: issue.id, scope: "needToDo" })}>
      <span className="tray-row-title">{issue.title}</span>
      <span className="tray-row-meta">
        <span className="mono muted">
          {projectOf(issue).short} #{issue.iid}
        </span>
        <span className={isDueSoon(issue) ? "due-soon" : "muted"}>{scheduleText(issue)}</span>
      </span>
    </button>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}
