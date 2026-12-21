import { useState } from "react";
import { useSession } from "../api/queries";
import { Sidebar } from "../components/Sidebar";
import { LoginScreen } from "../features/auth/LoginScreen";
import { RouteView, type Route } from "./routes";

/** Layout utama: sidebar di kiri, layar aktif di kanan. */
export function App() {
  const session = useSession();
  const [route, setRoute] = useState<Route>({ name: "merge-requests" });

  if (session.isPending) {
    return <div className="center muted">Memuat sesi…</div>;
  }

  if (!session.data) {
    return <LoginScreen restoreError={session.error ? String(session.error) : undefined} />;
  }

  return (
    <div className="app-shell">
      <Sidebar user={session.data} route={route} navigate={setRoute} />
      <main className="app-content">
        <RouteView route={route} navigate={setRoute} />
      </main>
    </div>
  );
}
