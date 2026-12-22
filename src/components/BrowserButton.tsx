import { openUrl } from "@tauri-apps/plugin-opener";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { Icon } from "./icons/Icon";

export function BrowserButton({ url }: { url: string }) {
  const { t } = useI18n();
  return (
    <Button className="btn-with-icon anim-hover" onClick={() => openUrl(url)}>
      <Icon name="external-link" size={14} />
      {t("common.openInBrowser")}
    </Button>
  );
}
