import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useProjects } from "../api/queries";
import type { Project } from "../api/types";
import { useSelectedProject } from "../app/project";
import { FolderStatus } from "./FolderStatus";
import { Icon } from "./icons/Icon";
import { useI18n } from "../i18n";
import { saveFolder, usePickFolder, useSavedFolders } from "../lib/repoFolder";

interface Props {
  /** Origin instance GitLab, mis. "https://gitlab.com". */
  gitlabUrl: string;
}

/**
 * Dropdown project di sidebar. Isinya project berbintang di GitLab.
 * Memilih project menyaring daftar MR dan Issues ke project itu.
 * Tiap project bisa punya folder clone lokal yang boleh dibaca agent AI.
 */
export function ProjectSwitcher({ gitlabUrl }: Props) {
  const { project, setProject } = useSelectedProject();
  const projects = useProjects();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const folders = useSavedFolders();
  const { pick, error: folderError } = usePickFolder();
  const rootRef = useRef<HTMLDivElement>(null);

  // Baris pertama (null) adalah "All projects".
  const options = useMemo<(Project | null)[]>(() => {
    const q = query.trim().toLowerCase();
    const list = (projects.data ?? []).filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.pathWithNamespace.toLowerCase().includes(q),
    );
    return q ? list : [null, ...list];
  }, [projects.data, query]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function toggle() {
    setOpen(!open);
    setQuery("");
    setCursor(0);
  }

  function choose(next: Project | null) {
    setProject(next);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter" && options.length > 0) {
      e.preventDefault();
      choose(options[cursor]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="project-switcher" ref={rootRef}>
      <button
        className="project-trigger anim-hover"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <ProjectAvatar project={project} />
        <span className="project-trigger-text">
          <span className="project-trigger-name">{project?.name ?? t("project.all")}</span>
          <span className="project-trigger-path">{project?.pathWithNamespace ?? t("project.allHint")}</span>
          {project && <FolderStatus projectUrl={project.webUrl} projectPath={project.pathWithNamespace} />}
        </span>
        <Icon name="chevrons-up-down" size={16} />
      </button>

      {open && (
        <div className="project-popover" onKeyDown={onKeyDown}>
          <input
            autoFocus
            className="project-search"
            placeholder={t("project.search")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
          />

          <ul className="project-options" role="listbox">
            {options.map((option, i) => {
              const folder = option && folders[option.webUrl];
              const selected = (option?.id ?? null) === (project?.id ?? null);
              return (
                <li
                  key={option?.id ?? "all"}
                  role="option"
                  aria-selected={selected}
                  className={i === cursor ? "project-option project-option-cursor" : "project-option"}
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => choose(option)}
                >
                  <ProjectAvatar project={option} />
                  <span className="project-option-text">
                    <span>{option?.name ?? t("project.all")}</span>
                    {option && <span className="project-option-path">{option.pathWithNamespace}</span>}
                    {option && (
                      // Tombol folder tidak ikut memilih project.
                      <span
                        className="project-folder"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.key === "Enter" && e.stopPropagation()}
                      >
                        <FolderStatus projectUrl={option.webUrl} projectPath={option.pathWithNamespace} />
                        <button className="link" onClick={() => pick(option.webUrl, option.pathWithNamespace)}>
                          {t(folder ? "folder.change" : "folder.attach")}
                        </button>
                        {folder && (
                          <button className="link" onClick={() => saveFolder(option.webUrl, null)}>
                            {t("folder.remove")}
                          </button>
                        )}
                      </span>
                    )}
                  </span>
                  {selected && <Icon name="check" size={14} />}
                </li>
              );
            })}
          </ul>

          {projects.isPending && <p className="project-empty">{t("project.loading")}</p>}
          {projects.error && <p className="project-empty error">{String(projects.error)}</p>}
          {projects.data?.length === 0 && <p className="project-empty">{t("project.none")}</p>}
          {query && options.length === 0 && projects.data?.length !== 0 && (
            <p className="project-empty">{t("project.noMatch", { query })}</p>
          )}

          {folderError && <p className="project-empty error">{folderError}</p>}

          <div className="project-footer">
            <button className="link" onClick={() => openUrl(`${gitlabUrl}/dashboard/projects/starred`)}>
              <Icon name="star" size={13} /> {t("project.starInGitlab")}
            </button>
            <button
              className="icon-button anim-hover"
              onClick={() => projects.refetch()}
              disabled={projects.isFetching}
              title={t("project.reload")}
              aria-label={t("project.reload")}
            >
              <Icon name="refresh-cw" size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Avatar project. Jatuh ke huruf awal jika tidak ada atau gagal dimuat (project private). */
function ProjectAvatar({ project }: { project: Project | null }) {
  const [failed, setFailed] = useState(false);
  if (project?.avatarUrl && !failed) {
    return <img className="project-avatar" src={project.avatarUrl} alt="" onError={() => setFailed(true)} />;
  }
  return <span className="project-avatar">{project ? project.name.slice(0, 1).toUpperCase() : "∗"}</span>;
}
