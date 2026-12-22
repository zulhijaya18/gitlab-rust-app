import { useI18n } from "../i18n";
import { Button } from "./Button";
import { Icon } from "./icons/Icon";

interface Props {
  onClick: () => void;
  disabled?: boolean;
}

export function RefreshButton({ onClick, disabled }: Props) {
  const { t } = useI18n();
  return (
    <Button
      className="btn-icon anim-hover"
      onClick={onClick}
      disabled={disabled}
      title={t("common.refresh")}
      aria-label={t("common.refresh")}
    >
      <Icon name="refresh-cw" size={15} />
    </Button>
  );
}
