import type { ModelCatalog } from "../api/types";
import { useI18n } from "../i18n";

interface Props {
  catalog: ModelCatalog;
  /** null berarti model default. */
  value: string | null;
  onChange: (model: string | null) => void;
  disabled: boolean;
}

/** Pilihan model Claude Code. */
export function ModelSelect({ catalog, value, onChange, disabled }: Props) {
  const { t } = useI18n();
  return (
    <label className="select">
      <span>{t("ai.model")}</span>
      <select value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">
          {catalog.defaultModel ? t("ai.defaultModelNamed", { model: catalog.defaultModel.name }) : t("ai.defaultModel")}
        </option>
        {catalog.models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </label>
  );
}
