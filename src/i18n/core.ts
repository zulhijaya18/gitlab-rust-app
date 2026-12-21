// Inti i18n tanpa React: bahasa aktif, terjemahan, dan locale Intl.
// Dipakai juga oleh helper non-komponen seperti lib/format.ts.

import { en, type Message, type MessageKey } from "./en";
import { id } from "./id";

export type Locale = "en" | "id";

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" },
];

const DICTIONARIES: Record<Locale, Record<MessageKey, Message>> = { en, id };
const STORAGE_KEY = "locale";

export type Params = Record<string, string | number>;

let current: Locale = load();

/** Bahasa tersimpan, atau English sebagai default. */
function load(): Locale {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "id" || saved === "en" ? saved : "en";
}

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale) {
  current = locale;
  localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.lang = locale;
}

/** Terjemahkan `key`. `{nama}` diganti dari `params`; bentuk jamak dipilih dari `params.count`. */
export function translate(key: MessageKey, params?: Params): string {
  const message = DICTIONARIES[current][key] ?? en[key];
  const template =
    typeof message === "string" ? message : Number(params?.count) === 1 ? message.one : message.other;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params && name in params ? String(params[name]) : match,
  );
}

/** Teks label status GitLab, mis. "success" -> "Passed". Status tak dikenal tampil apa adanya. */
export function translateStatus(status: string): string {
  const key = `status.${status}` as MessageKey;
  return key in en ? translate(key) : status.replace(/_/g, " ");
}

document.documentElement.lang = current;
