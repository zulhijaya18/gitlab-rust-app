//! Struct hasil parse JSON GitLab.
//!
//! Field dibaca dalam snake_case (format GitLab) dan dikirim ke React dalam
//! camelCase. Hanya field yang dipakai UI yang disimpan, supaya data kecil.
//! Tipe TypeScript yang sama ada di `src/api/types.ts`.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct User {
    pub id: u64,
    pub username: String,
    pub name: String,
    pub avatar_url: Option<String>,
    pub web_url: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct MergeRequest {
    pub id: u64,
    pub iid: u64,
    pub project_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub state: String,
    #[serde(default)]
    pub draft: bool,
    pub source_branch: String,
    pub target_branch: String,
    pub author: User,
    pub web_url: String,
    pub created_at: Option<String>,
    pub updated_at: String,
    #[serde(default)]
    pub reviewers: Vec<User>,
    #[serde(default)]
    pub user_notes_count: u32,
    // Field di bawah hanya terisi di endpoint detail MR.
    pub head_pipeline: Option<Pipeline>,
    #[serde(default)]
    pub has_conflicts: bool,
    /// Alasan MR bisa/tidak bisa di-merge, mis. "mergeable", "not_approved", "conflict".
    pub detailed_merge_status: Option<String>,
    /// Commit terakhir di source branch.
    pub sha: Option<String>,
    /// Commit pembanding diff, dibutuhkan untuk berkomentar di sebuah baris.
    #[serde(skip_serializing)]
    pub diff_refs: Option<DiffRefs>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DiffRefs {
    pub base_sha: String,
    pub start_sha: String,
    pub head_sha: String,
}

/// Baris diff tempat komentar menempel. Baris yang tidak berubah butuh kedua nomor.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffLineRef {
    pub old_path: String,
    pub new_path: String,
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
}

/// Status approval MR. `approvals_required`/`approvals_left` hanya ada di GitLab berbayar.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Approvals {
    pub approved_by: Vec<User>,
    pub approvals_required: Option<u32>,
    pub approvals_left: Option<u32>,
}

#[derive(Deserialize)]
pub(crate) struct ApprovalsRaw {
    #[serde(default)]
    approved_by: Vec<ApprovedBy>,
    approvals_required: Option<u32>,
    approvals_left: Option<u32>,
}

#[derive(Deserialize)]
struct ApprovedBy {
    user: User,
}

impl From<ApprovalsRaw> for Approvals {
    fn from(raw: ApprovalsRaw) -> Self {
        Self {
            approved_by: raw.approved_by.into_iter().map(|a| a.user).collect(),
            approvals_required: raw.approvals_required,
            approvals_left: raw.approvals_left,
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Commit {
    pub id: String,
    pub short_id: String,
    pub title: String,
    pub author_name: String,
    pub created_at: String,
    pub web_url: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct DiffFile {
    pub old_path: String,
    pub new_path: String,
    pub diff: String,
    pub new_file: bool,
    pub renamed_file: bool,
    pub deleted_file: bool,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Discussion {
    pub id: String,
    #[serde(default)]
    pub individual_note: bool,
    pub notes: Vec<Note>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Note {
    pub id: u64,
    pub body: String,
    pub author: User,
    pub created_at: String,
    pub system: bool,
    #[serde(default)]
    pub resolvable: bool,
    pub resolved: Option<bool>,
    /// Ada jika komentar menempel di baris diff.
    pub position: Option<NotePosition>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct NotePosition {
    pub old_path: Option<String>,
    pub new_path: Option<String>,
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Pipeline {
    pub id: u64,
    pub project_id: u64,
    pub status: String,
    #[serde(rename(deserialize = "ref"))]
    pub git_ref: String,
    pub sha: String,
    pub web_url: String,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Job {
    pub id: u64,
    pub name: String,
    pub stage: String,
    pub status: String,
    /// Detik. Kosong jika job belum selesai.
    pub duration: Option<f64>,
    pub web_url: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Issue {
    pub id: u64,
    pub iid: u64,
    pub project_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub state: String,
    /// Butuh query `with_labels_details=true` supaya label membawa warna.
    #[serde(default)]
    pub labels: Vec<Label>,
    #[serde(default)]
    pub assignees: Vec<User>,
    pub milestone: Option<Milestone>,
    pub due_date: Option<String>,
    #[serde(default)]
    pub user_notes_count: u32,
    pub references: References,
    pub web_url: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Label {
    pub name: String,
    /// Warna hex dari GitLab, mis. "#dc143c".
    pub color: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Milestone {
    pub title: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct References {
    /// Referensi lengkap, mis. "platform/web-app#214".
    pub full: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all(serialize = "camelCase"))]
pub struct Project {
    pub id: u64,
    pub name: String,
    /// mis. "platform/web-app". Dipakai sebagai `projectPath` di GraphQL.
    pub path_with_namespace: String,
    pub avatar_url: Option<String>,
    pub web_url: String,
}
