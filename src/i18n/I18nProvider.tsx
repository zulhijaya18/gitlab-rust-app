import { createContext, Fragment, useCallback, useContext, useState, type ReactNode } from "react";
import type { MessageKey } from "./en";
import { getLocale, setLocale as saveLocale, translate, type Locale, type Params } from "./core";

interface I18n {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, params?: Params) => string;
  /** Seperti `t`, tapi `{nama}` boleh diganti elemen React, mis. <code>. */
  tRich: (key: MessageKey, nodes: Record<string, ReactNode>) => ReactNode[];
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getLocale);

  const setLocale = useCallback((next: Locale) => {
    saveLocale(next);
    setLocaleState(next);
  }, []);

  const value: I18n = {
    locale,
    setLocale,
    t: translate,
    tRich: (key, nodes) =>
      translate(key)
        .split(/(\{\w+\})/)
        .map((part, i) => {
          const name = /^\{(\w+)\}$/.exec(part)?.[1];
          return <Fragment key={i}>{name && name in nodes ? nodes[name] : part}</Fragment>;
        }),
  };

  // `key` memaksa seluruh UI dirender ulang saat bahasa berganti, termasuk
  // teks dari helper non-hook (format tanggal, status). State layar dan cache
  // data tetap ada karena disimpan di luar komponen.
  return (
    <I18nContext.Provider value={value}>
      <Fragment key={locale}>{children}</Fragment>
    </I18nContext.Provider>
  );
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n harus dipakai di dalam I18nProvider");
  return i18n;
}
