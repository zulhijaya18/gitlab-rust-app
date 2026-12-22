// Format teks kecil untuk tampilan. Mengikuti bahasa aktif (i18n).

import { getLocale, translate, type Locale } from "../i18n";

/** Locale Intl per bahasa aplikasi. */
const INTL: Record<Locale, string> = { en: "en", id: "id" };

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "12 min. ago" / "12 mnt. lalu", "yesterday" / "kemarin", dst. */
export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const relative = new Intl.RelativeTimeFormat(INTL[getLocale()], { numeric: "auto", style: "short" });
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return relative.format(Math.round(seconds / size), unit);
    }
  }
  return translate("time.justNow");
}

/** 75 -> "1m 15s". */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "–";
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/** 64_000_000 -> "61 MB". */
export function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

/** "2026-12-24" -> "Dec 24" / "24 Des". Tanggal dibaca sebagai waktu lokal. */
export function formatShortDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat(INTL[getLocale()], { month: "short", day: "numeric" }).format(
    new Date(y, m - 1, d),
  );
}

/** ISO -> "Dec 24, 2026" / "24 Des 2026". */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(INTL[getLocale()], { dateStyle: "medium" }).format(new Date(iso));
}

/** ISO -> tanggal dan jam lengkap, untuk tooltip. */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(INTL[getLocale()], { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** Timestamp ms -> "20:21" (24 jam). */
export function formatClock(ms: number): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(ms);
}

/** Selisih hari dari hari ini ke "YYYY-MM-DD". Negatif = sudah lewat. */
export function daysUntil(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);
}
