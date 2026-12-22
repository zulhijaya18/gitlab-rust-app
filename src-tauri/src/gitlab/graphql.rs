//! Query GraphQL GitLab untuk daftar MR.
//!
//! REST `/merge_requests` tidak membawa status pipeline, approval, dan
//! diff stats per MR. Satu query GraphQL mengambil semuanya sekaligus,
//! lalu diratakan menjadi `MergeRequestSummary` untuk React.

use serde::{Deserialize, Serialize};

/// Field yang diambil untuk tiap MR di daftar.
const MR_FIELDS: &str = r#"
  id iid title description draft state sourceBranch targetBranch webUrl createdAt updatedAt
  userNotesCount
  project { id fullPath webUrl }
  author { name username avatarUrl }
  headPipeline { id status }
  approvedBy { nodes { username } }
  reviewers { nodes { name username } }
  diffStatsSummary { additions deletions fileCount }
"#;

/// `field` adalah koneksi di `currentUser`, mis. `assignedMergeRequests(state: opened)`.
pub fn merge_requests_query(field: &str) -> String {
    format!(
        "query {{ currentUser {{ list: {field} {{ nodes {{ {MR_FIELDS} }} }} }} }}"
    )
}

/// MR terbuka dari semua orang di satu project.
pub fn project_merge_requests_query(full_path: &str) -> String {
    // String JSON juga string GraphQL yang valid, jadi path aman di-escape.
    let path = serde_json::Value::String(full_path.to_string());
    format!(
        "query {{ project(fullPath: {path}) {{ list: mergeRequests(state: opened, sort: UPDATED_DESC, first: 50) {{ nodes {{ {MR_FIELDS} }} }} }} }}"
    )
}

// ---- Bentuk respons GraphQL (camelCase) ---------------------------------

#[derive(Deserialize)]
pub struct GraphQlResponse<T> {
    pub data: Option<T>,
    pub errors: Option<Vec<GraphQlError>>,
}

#[derive(Deserialize)]
pub struct GraphQlError {
    pub message: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeRequestsData {
    pub current_user: Option<MergeRequestList>,
}

#[derive(Deserialize)]
pub struct ProjectMergeRequestsData {
    pub project: Option<MergeRequestList>,
}

#[derive(Deserialize)]
pub struct MergeRequestList {
    pub list: Connection<GqlMergeRequest>,
}

#[derive(Deserialize)]
pub struct Connection<T> {
    pub nodes: Vec<T>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GqlMergeRequest {
    id: String,
    iid: String,
    title: String,
    description: Option<String>,
    draft: bool,
    state: String,
    source_branch: String,
    target_branch: String,
    web_url: Option<String>,
    created_at: String,
    updated_at: String,
    user_notes_count: Option<u32>,
    project: GqlProject,
    author: Option<Person>,
    head_pipeline: Option<GqlPipeline>,
    approved_by: Option<Connection<GqlUsername>>,
    reviewers: Option<Connection<Person>>,
    diff_stats_summary: Option<DiffStats>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct GqlProject {
    id: String,
    full_path: String,
    web_url: Option<String>,
}

#[derive(Deserialize)]
struct GqlPipeline {
    id: String,
    status: String,
}

#[derive(Deserialize)]
struct GqlUsername {
    username: String,
}

// ---- Bentuk yang dikirim ke React ---------------------------------------
// Tipe TypeScript yang sama ada di `src/api/types.ts`.

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub name: String,
    pub username: String,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffStats {
    pub additions: u32,
    pub deletions: u32,
    pub file_count: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PipelineSummary {
    pub id: u64,
    /// Huruf kecil, sama dengan REST: "success", "running", "failed", …
    pub status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reviewer {
    pub name: String,
    pub username: String,
    pub approved: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeRequestSummary {
    pub id: u64,
    pub iid: u64,
    pub project_id: u64,
    pub project_path: String,
    pub project_url: String,
    pub title: String,
    pub description: Option<String>,
    pub draft: bool,
    pub state: String,
    pub source_branch: String,
    pub target_branch: String,
    pub web_url: String,
    pub created_at: String,
    pub updated_at: String,
    pub author: Option<Person>,
    pub user_notes_count: u32,
    pub pipeline: Option<PipelineSummary>,
    pub reviewers: Vec<Reviewer>,
    /// Jumlah user yang sudah approve.
    pub approvals: u32,
    pub changes: Option<DiffStats>,
}

impl From<GqlMergeRequest> for MergeRequestSummary {
    fn from(mr: GqlMergeRequest) -> Self {
        let approved_by: Vec<String> = mr
            .approved_by
            .map(|c| c.nodes.into_iter().map(|u| u.username).collect())
            .unwrap_or_default();
        let reviewers = mr
            .reviewers
            .map(|c| c.nodes)
            .unwrap_or_default()
            .into_iter()
            .map(|p| Reviewer {
                approved: approved_by.contains(&p.username),
                name: p.name,
                username: p.username,
            })
            .collect();
        let project_url = mr.project.web_url.unwrap_or_default();

        Self {
            id: gid_number(&mr.id),
            iid: mr.iid.parse().unwrap_or(0),
            project_id: gid_number(&mr.project.id),
            project_path: mr.project.full_path,
            web_url: mr
                .web_url
                .unwrap_or_else(|| format!("{project_url}/-/merge_requests/{}", mr.iid)),
            project_url,
            title: mr.title,
            description: mr.description,
            draft: mr.draft,
            state: mr.state,
            source_branch: mr.source_branch,
            target_branch: mr.target_branch,
            created_at: mr.created_at,
            updated_at: mr.updated_at,
            author: mr.author,
            user_notes_count: mr.user_notes_count.unwrap_or(0),
            pipeline: mr.head_pipeline.map(|p| PipelineSummary {
                id: gid_number(&p.id),
                status: p.status.to_lowercase(),
            }),
            reviewers,
            approvals: approved_by.len() as u32,
            changes: mr.diff_stats_summary,
        }
    }
}

/// "gid://gitlab/MergeRequest/123" -> 123.
fn gid_number(gid: &str) -> u64 {
    gid.rsplit('/').next().and_then(|n| n.parse().ok()).unwrap_or(0)
}
