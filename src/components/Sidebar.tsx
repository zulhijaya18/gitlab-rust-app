import { useLogout } from "../api/queries";
import type { User } from "../api/types";
import { NAV_ITEMS, navNameOf, type Navigate, type Route } from "../app/routes";
import { Icon } from "./icons/Icon";
import { Logo } from "./Logo";
import { MemoryMeter } from "./MemoryMeter";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { useI18n } from "../i18n";
import { LanguageToggle } from "./LanguageToggle";

interface Props {
  user: User;
  route: Route;
  navigate: Navigate;
}

export function Sidebar({ user, route, navigate }: Props) {
  const logout = useLogout();
  const { t } = useI18n();
  const active = navNameOf(route);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Logo subtitle={hostOf(user.webUrl)} />
      </div>

      <ProjectSwitcher gitlabUrl={originOf(user.webUrl)} />

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.name}
            className={item.name === active ? "nav-item anim-hover nav-item-active" : "nav-item anim-hover"}
            onClick={() => navigate({ name: item.name })}
          >
            <Icon name={item.icon} />
            {t(item.label)}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user" title={user.username}>
          <span className="avatar">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" />
            ) : (
              user.username.slice(0, 1).toUpperCase()
            )}
            <span className="status-dot" />
          </span>
          <span className="sidebar-user-info">
            <span className="sidebar-user-name">{user.username}</span>
            <span className="sidebar-user-status">{t("sidebar.connected")}</span>
          </span>
        </div>

        <div className="sidebar-footer-row">
          <MemoryMeter />
          <div className="sidebar-actions">
            <LanguageToggle />
            <ThemeToggle />
            <button
              className="icon-button anim-hover"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              title={t("sidebar.logout")}
              aria-label={t("sidebar.logout")}
            >
              <Icon name="log-out" size={16} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

/** "https://gitlab.com/zull" -> "https://gitlab.com". */
function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}

/** "https://gitlab.com/zull" -> "gitlab.com". */
function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}
