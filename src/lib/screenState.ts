// State layar yang bertahan saat layar di-unmount, mis. pindah dari daftar MR
// ke review lalu kembali. Disimpan di memori saja: hilang saat app ditutup
// atau logout (lihat clearScreenState).

import { useCallback, useState, type SetStateAction } from "react";

const store = new Map<string, unknown>();

/** Seperti useState, tapi nilainya diingat per `key` selama sesi app. */
export function useScreenState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (store.has(key) ? (store.get(key) as T) : initial));

  const set = useCallback(
    (next: SetStateAction<T>) =>
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        store.set(key, resolved);
        return resolved;
      }),
    [key],
  );

  return [value, set] as const;
}

/** Baca dan tulis nilai mentah, untuk yang bukan state React (mis. posisi scroll). */
export const screenMemory = {
  get: (key: string) => store.get(key),
  set: (key: string, value: unknown) => store.set(key, value),
};

/** Lupakan semua state layar. Dipanggil saat logout. */
export function clearScreenState() {
  store.clear();
}
