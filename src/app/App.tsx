import { useState } from "react";
import { useSession } from "../api/queries";
import { Sidebar } from "../components/Sidebar";
import { LoginScreen } from "../features/auth/LoginScreen";
import { ProjectProvider } from "./project";
import { RouteView, type Route } from "./routes";
import { useI18n } from "../i18n";

/** Layout utama: sidebar di kiri, layar aktif di kanan. */
export function App() {
  const session = useSession();
  const { t } = useI18n();
  const [route, setRoute] = useState<Route>({ name: "merge-requests" });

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
          <RouteView route={route} navigate={setRoute} />
        </main>
      </div>
    </ProjectProvider>
  );
}
