//! Folder clone lokal yang boleh dibaca agent.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

use serde::Serialize;
use tokio::process::Command;

use crate::error::{AppError, AppResult};

static SNAPSHOTS: AtomicUsize = AtomicUsize::new(0);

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

/// Salinan sementara isi repo pada satu commit. Foldernya terhapus sendiri setelah dipakai.
pub struct Snapshot(PathBuf);

impl Snapshot {
    /// Folder berisi kodenya.
    pub fn code(&self) -> PathBuf {
        self.0.join("code")
    }
}

impl Drop for Snapshot {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// Salin isi commit `sha` dari repo di `path`, tanpa menyentuh branch atau file kerja pengguna.
/// None kalau commit-nya belum ada di komputer ini.
pub async fn snapshot(path: &Path, sha: &str) -> AppResult<Option<Snapshot>> {
    if sha.len() < 40 || !sha.chars().all(|c| c.is_ascii_hexdigit()) {
        return Ok(None);
    }
    // Path di diff dihitung dari akar repo, sedangkan pengguna boleh memilih subfolder.
    let Some(root) = git(path, &["rev-parse", "--show-toplevel"]).await else { return Ok(None) };
    let root = Path::new(root.trim_end_matches('\n'));
    if git(root, &["cat-file", "-e", &format!("{sha}^{{commit}}")]).await.is_none() {
        return Ok(None);
    }

    let failed = |e: std::io::Error| AppError::Folder(format!("salinan kode MR gagal dibuat: {e}"));
    let count = SNAPSHOTS.fetch_add(1, Ordering::Relaxed);
    let folder = std::env::temp_dir().join(format!("glab-rust-review-{}-{count}", std::process::id()));
    // `create_dir` gagal kalau foldernya sudah ada, jadi isi lama tidak pernah terpakai.
    std::fs::create_dir(&folder).map_err(failed)?;
    let snapshot = Snapshot(folder.canonicalize().map_err(failed)?);
    let code = snapshot.0.join("code");
    let archive = snapshot.0.join("code.tar");
    std::fs::create_dir(&code).map_err(failed)?;

    // Filter LFS dimatikan supaya git tidak mengunduh file besar.
    let archived = Command::new("git")
        .args(["-c", "filter.lfs.smudge=", "-c", "filter.lfs.process=", "-c", "filter.lfs.required=false", "-C"])
        .arg(root)
        .args(["archive", "--format=tar", "-o"])
        .arg(&archive)
        .arg(sha)
        .kill_on_drop(true)
        .output()
        .await
        .map_err(failed)?;
    let unpacked = Command::new("tar").arg("-xf").arg(&archive).arg("-C").arg(&code).kill_on_drop(true).output();
    if !archived.status.success() || !unpacked.await.map_err(failed)?.status.success() {
        return Err(AppError::Folder("salinan kode MR gagal dibuat".into()));
    }
    let _ = std::fs::remove_file(&archive);
    Ok(Some(snapshot))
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

    #[tokio::test]
    async fn snapshots_a_commit_without_touching_the_repo() {
        let repo = std::env::temp_dir().join(format!("glab-rust-snapshot-test-{}", std::process::id()));
        std::fs::create_dir_all(repo.join("src")).unwrap();
        let commit = async |text: &str| {
            std::fs::write(repo.join("src/a.txt"), text).unwrap();
            git(&repo, &["add", "."]).await.unwrap();
            let user = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"];
            git(&repo, &[&user[..], &["commit", "-qm", "x"]].concat()).await.unwrap();
            git(&repo, &["rev-parse", "HEAD"]).await.unwrap().trim().to_string()
        };
        git(&repo, &["init", "-q"]).await.unwrap();
        let old = commit("old").await;
        commit("new").await;
        std::fs::write(repo.join("src/a.txt"), "unsaved").unwrap();

        // Dari subfolder pun yang disalin seluruh repo.
        let copy = snapshot(&repo.join("src"), &old).await.unwrap().unwrap();
        let code = copy.code();
        assert_eq!(std::fs::read_to_string(code.join("src/a.txt")).unwrap(), "old");
        assert_eq!(std::fs::read_to_string(repo.join("src/a.txt")).unwrap(), "unsaved");
        drop(copy);
        assert!(!code.exists());

        assert!(snapshot(&repo, &"0".repeat(40)).await.unwrap().is_none());
        assert!(snapshot(&repo, "--output=x").await.unwrap().is_none());
        std::fs::remove_dir_all(&repo).unwrap();
    }
}
