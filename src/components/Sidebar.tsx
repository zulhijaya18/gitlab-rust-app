import { useLogout } from "../api/queries";
import type { User } from "../api/types";
import { NAV_ITEMS, navNameOf, type Navigate, type Route } from "../app/routes";
import { Button } from "./Button";
import { MemoryMeter } from "./MemoryMeter";

interface Props {
  user: User;
  route: Route;
  navigate: Navigate;
}

export function Sidebar({ user, route, navigate }: Props) {
  const logout = useLogout();
  const active = navNameOf(route);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">glab-rust</div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.name}
            className={item.name === active ? "nav-item nav-item-active" : "nav-item"}
            onClick={() => navigate({ name: item.name })}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <MemoryMeter />
        <div className="sidebar-user">
          <span className="mono">@{user.username}</span>
          <Button onClick={() => logout.mutate()} disabled={logout.isPending}>
            Logout
          </Button>
        </div>
      </div>
    </aside>
  );
}
