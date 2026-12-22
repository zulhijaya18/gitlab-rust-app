import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { useSession } from "../api/queries";
import { Sidebar } from "../components/Sidebar";
import { REVEAL_KEY } from "../components/VirtualList";
import { LoginScreen } from "../features/auth/LoginScreen";
import { OpenIssueContext } from "./openIssue";
import { ProjectProvider } from "./project";
import { screenMemory } from "../lib/screenState";
import { RouteView, type Route } from "./routes";
import { useI18n } from "../i18n";

/** Layout utama: sidebar di kiri, layar aktif di kanan. */
export function App() {
  const session = useSession();
  const { t } = useI18n();
  const [route, setRoute] = useState<Route>({ name: "merge-requests" });
  // Naik setiap navigasi dari mini window, supaya layar tujuan dibuat ulang
  // dan membaca pilihan baru (mis. issue yang diklik).
  const [navKey, setNavKey] = useState(0);

  useEffect(() => {
    const unlisten = listen<Route & { issueId?: number; scope?: string }>("external-navigate", ({ payload }) => {
      if (payload.name === "issues" && payload.issueId) {
        screenMemory.set("issues.scope", payload.scope ?? "assigned");
        screenMemory.set("issues.selectedId", payload.issueId);
        screenMemory.set(REVEAL_KEY, payload.issueId);
      }
      const { issueId: _id, scope: _scope, ...next } = payload;
      setRoute(next as Route);
      setNavKey((k) => k + 1);
    });
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  if (session.isPending) {
    return <div className="center muted">{t("app.loadingSession")}</div>;
  }

  if (!session.data) {
    return <LoginScreen restoreError={session.error ? String(session.error) : undefined} />;
  }

  return (
    <ProjectProvider>
      <div className="app-shell">
        <Sidebar user={session.data} route={route} navigate={setRoute} />
        <main className="app-content">
          <OpenIssueContext.Provider
            value={(projectPath, iid) => setRoute({ name: "issue-detail", projectPath, iid, back: route })}
          >
            <RouteView key={navKey} route={route} navigate={setRoute} />
          </OpenIssueContext.Provider>
        </main>
      </div>
    </ProjectProvider>
  );
}
