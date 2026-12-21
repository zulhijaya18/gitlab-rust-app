import { LOCALES, useI18n } from "../i18n";

/** Tombol ganti bahasa English / Indonesia. Teks menunjukkan bahasa aktif. */
export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  const next = LOCALES.find((l) => l.value !== locale) ?? LOCALES[0];
  const label = t("language.switchTo", { language: next.label });

  return (
    <button
      className="icon-button icon-button-lg language-toggle"
      onClick={() => setLocale(next.value)}
      title={label}
      aria-label={label}
    >
      {locale.toUpperCase()}
    </button>
  );
}
