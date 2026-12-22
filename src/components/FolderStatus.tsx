import { useRepoFolder } from "../api/queries";
import { useI18n } from "../i18n";
import { useSavedFolders } from "../lib/repoFolder";
import { Icon } from "./icons/Icon";

interface Props {
  projectUrl: string;
  /** mis. "platform/web-app" */
  projectPath: string;
}

/**
 * Status folder kode sebuah project, selalu dengan teks: belum terpasang,
 * terpasang, repo berbeda, atau tidak bisa dibuka.
 */
export function FolderStatus({ projectUrl, projectPath }: Props) {
  const { t } = useI18n();
  const folder = useSavedFolders()[projectUrl];
  const info = useRepoFolder(folder?.path, projectPath);

  if (!folder) return <span className="folder-status">{t("folder.none")}</span>;

  const name = folderName(folder.path);
  if (info.error) {
    return (
      <span className="folder-status folder-status-error" title={`${folder.path}\n${String(info.error)}`}>
        {t("folder.broken", { name })}
      </span>
    );
  }
  if (info.data && !info.data.matchesProject) {
    return (
      <span
        className="folder-status folder-status-warning"
        title={`${folder.path}\n${t("ai.folderMismatch", { project: projectPath })}`}
      >
        {t("folder.mismatch", { name })}
      </span>
    );
  }
  return (
    <span className="folder-status folder-status-ok" title={folder.path}>
      <Icon name="check" size={12} />
      {t("folder.attached", { name })}
    </span>
  );
}

/** Nama folder saja supaya muat di sidebar. Path lengkapnya di tooltip. */
function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}
