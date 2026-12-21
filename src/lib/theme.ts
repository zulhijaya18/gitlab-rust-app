export type Theme = "light" | "dark";

const KEY = "theme";

/** Pilihan tersimpan, atau tema sistem kalau belum pernah memilih. */
export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
}

/** Panggil sekali sebelum render pertama, supaya tidak berkedip. */
export function initTheme() {
  applyTheme(getTheme());
}
