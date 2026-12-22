//! Folder clone lokal yang boleh dibaca agent.

use std::path::{Path, PathBuf};

use serde::Serialize;
use tokio::process::Command;

use crate::error::{AppError, AppResult};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepoFolder {
    pub path: PathBuf,
    /// Kosong kalau HEAD tidak berada di branch.
    pub branch: String,
    /// Salah satu remote menunjuk ke project GitLab yang diminta.
    pub matches_project: bool,
}

/// Periksa folder. Harus berada di dalam repo git, dan bukan folder home atau induknya,
/// supaya agent tidak mendapat akses ke seluruh file pribadi.
pub async fn inspect(path: &Path, project_path: &str) -> AppResult<RepoFolder> {
    let path = path
        .canonicalize()
        .map_err(|e| AppError::Folder(format!("{} tidak bisa dibuka: {e}", path.display())))?;
    let home = std::env::home_dir().and_then(|home| home.canonicalize().ok());
    if home.is_some_and(|home| home.starts_with(&path)) {
        return Err(AppError::Folder("folder ini terlalu luas. Pilih folder repo project".into()));
    }
    let remotes = git(&path, &["remote", "-v"])
        .await
        .ok_or_else(|| AppError::Folder(format!("{} bukan repo git", path.display())))?;
    let branch = git(&path, &["branch", "--show-current"]).await.unwrap_or_default();
    Ok(RepoFolder {
        matches_project: has_remote(&remotes, project_path),
        branch: branch.trim().to_string(),
        path,
    })
}

async fn git(folder: &Path, args: &[&str]) -> Option<String> {
    let output = Command::new("git").arg("-C").arg(folder).args(args).output().await.ok()?;
    output.status.success().then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Cocokkan path project saja, bukan host, karena host SSH sering memakai alias.
fn has_remote(remotes: &str, project_path: &str) -> bool {
    let wanted = project_path.to_lowercase();
    remotes.lines().filter_map(|line| line.split_whitespace().nth(1)).any(|url| {
        let url = url.to_lowercase();
        let url = url.trim_end_matches('/').trim_end_matches(".git");
        url.strip_suffix(&wanted).is_some_and(|rest| rest.ends_with('/') || rest.ends_with(':'))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_remote_by_project_path() {
        for url in [
            "git@gitlab.com:Platform/web-app.git",
            "https://gitlab.com/platform/web-app",
            "ssh://git@git.example.com:2222/platform/web-app.git",
        ] {
            assert!(has_remote(&format!("origin\t{url} (fetch)"), "platform/web-app"), "{url}");
        }
        assert!(!has_remote("origin\tgit@gitlab.com:my-platform/web-app.git (fetch)", "platform/web-app"));
        assert!(!has_remote("origin\tgit@gitlab.com:platform/web-app-2.git (fetch)", "platform/web-app"));
        assert!(!has_remote("", "platform/web-app"));
    }

    #[tokio::test]
    async fn rejects_home_and_its_parents() {
        let home = std::env::home_dir().unwrap();
        assert!(inspect(&home, "a/b").await.is_err());
        assert!(inspect(Path::new("/"), "a/b").await.is_err());
    }
}
