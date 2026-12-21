import { openUrl } from "@tauri-apps/plugin-opener";
import { useState, type FormEvent } from "react";
import { useLogin } from "../../api/queries";
import { Button } from "../../components/Button";
import { ThemeToggle } from "../../components/ThemeToggle";
import { Logo } from "../../components/Logo";
import { useI18n } from "../../i18n";
import { LanguageToggle } from "../../components/LanguageToggle";

const DEFAULT_URL = "https://gitlab.com";

const HIGHLIGHTS = ["login.point.keychain", "login.point.pinned", "login.point.browser"] as const;

/** Layar "Connect to GitLab": panel info di kiri, form di kanan. */
export function LoginScreen({ restoreError }: { restoreError?: string }) {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_URL);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const login = useLogin();
  const { t, tRich } = useI18n();

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate({ baseUrl, token });
  }

  function openTokenPage() {
    const base = (baseUrl.trim() || DEFAULT_URL).replace(/\/+$/, "");
    openUrl(`${base}/-/user_settings/personal_access_tokens`);
  }

  const error = login.error ? String(login.error) : restoreError;

  return (
    <div className="login">
      <section className="login-intro">
        <Logo size="lg" />

        <div className="login-pitch">
          <h1>{t("login.pitch")}</h1>
          <p className="login-lead">{t("login.lead")}</p>
          <ul className="login-points">
            {HIGHLIGHTS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </div>

        <p className="muted">{t("login.worksWith")}</p>
      </section>

      <section className="login-form-pane">
        <div className="login-theme">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        <form className="login-form" onSubmit={submit}>
          <div>
            <h2>{t("login.title")}</h2>
            <p className="muted">{t("login.subtitle")}</p>
          </div>

          <label className="field">
            <span className="field-label">{t("login.url")}</span>
            <input
              className="input-mono"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              spellCheck={false}
              required
            />
          </label>

          <div className="field">
            <label className="field-label" htmlFor="token">
              {t("login.token")}
            </label>
            <div className="input-row">
              <input
                id="token"
                className="input-mono"
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="glpat-xxxxxxxxxxxxxxxxxxxx"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <Button type="button" onClick={() => setShowToken(!showToken)}>
                {showToken ? t("login.hide") : t("login.show")}
              </Button>
            </div>
            <small className="muted">
              {tRich("login.scopeHint", { readApi: <code>read_api</code>, api: <code>api</code> })}
            </small>
          </div>

          {error && <p className="error">{error}</p>}

          <Button variant="primary" type="submit" className="btn-block" disabled={login.isPending}>
            {login.isPending ? t("login.connecting") : t("login.connect")}
          </Button>

          <button type="button" className="link" onClick={openTokenPage}>
            {t("login.howToToken")}
          </button>
        </form>
      </section>
    </div>
  );
}
