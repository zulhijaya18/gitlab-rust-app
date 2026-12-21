import { useState } from "react";
import { getTheme, setTheme, type Theme } from "../lib/theme";
import { Icon } from "./icons/Icon";
import { useI18n } from "../i18n";

/** Tombol ganti tema gelap/terang. Icon menunjukkan tema tujuan: matahari di dark, bulan di light. */
export function ThemeToggle() {
  const [theme, setCurrent] = useState<Theme>(getTheme);
  const { t } = useI18n();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? t("theme.toLight") : t("theme.toDark");

  function toggle() {
    setTheme(next);
    setCurrent(next);
  }

  return (
    <button className="icon-button icon-button-lg anim-hover" onClick={toggle} title={label} aria-label={label}>
      <Icon name={next === "light" ? "sun" : "moon"} size={20} />
    </button>
  );
}
