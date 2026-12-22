// Pilihan model Claude Code, diingat di komputer ini.

import { useState } from "react";
import type { ModelCatalog } from "../api/types";

const KEY = "glab-rust.model";

/** Model terpilih, atau null untuk default. Model yang sudah tidak tersedia kembali ke default. */
export function useModelChoice(catalog: ModelCatalog | null | undefined) {
  const [saved, setSaved] = useState(() => localStorage.getItem(KEY));
  const model = catalog?.models.some((m) => m.id === saved) ? saved : null;

  function setModel(id: string | null) {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
    setSaved(id);
  }

  return [model, setModel] as const;
}
