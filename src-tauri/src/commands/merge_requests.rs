use std::sync::Arc;

use serde::Deserialize;
use tauri::State;
use tokio::task::JoinSet;

use crate::error::AppResult;
use crate::gitlab::{Approvals, Commit, DiffFile, Discussion, MergeRequest, MergeRequestSummary, Pipeline};
use crate::state::{AppState, Session};

/// Jumlah project yang diambil bersamaan untuk tab All.
const ALL_CONCURRENCY: usize = 8;

/// Tab di layar Merge requests.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MrScope {
    Assigned,
    ReviewRequested,
    Created,
    Merged,
    /// MR terbuka dari semua orang, di project aktif atau semua project berbintang.
    All,
}

#[tauri::command]
pub async fn list_merge_requests(
    state: State<'_, AppState>,
    scope: MrScope,
    project_path: Option<String>,
) -> AppResult<Vec<MergeRequestSummary>> {
    let session = state.session().await?;
    let (connection, args) = match scope {
        MrScope::All => return list_all(session, project_path).await,
        MrScope::Assigned => ("assignedMergeRequests", "state: opened, sort: UPDATED_DESC"),
        MrScope::ReviewRequested => ("reviewRequestedMergeRequests", "state: opened, sort: UPDATED_DESC"),
        MrScope::Created => ("authoredMergeRequests", "state: opened, sort: UPDATED_DESC"),
        MrScope::Merged => ("authoredMergeRequests", "state: merged, sort: MERGED_AT_DESC"),
    };
    // String JSON juga string GraphQL yang valid, jadi path aman di-escape.
    let project = project_path
        .map(|path| format!(", projectPath: {}", serde_json::Value::String(path)))
        .unwrap_or_default();
    let field = format!("{connection}({args}, first: 50{project})");
    session.client.merge_request_summaries(&field).await
}

/// GitLab tidak punya koneksi "semua MR" di `currentUser`, jadi MR diambil per
/// project: project aktif, atau semua project berbintang (isi dropdown sidebar).
async fn list_all(session: Arc<Session>, project_path: Option<String>) -> AppResult<Vec<MergeRequestSummary>> {
    if let Some(path) = project_path {
        return session.client.project_merge_request_summaries(&path).await;
    }

    let projects = session.client.starred_projects().await?;
    let mut paths = projects.into_iter().map(|p| p.path_with_namespace);
    let mut tasks = JoinSet::new();
    let mut all = Vec::new();
    loop {
        while tasks.len() < ALL_CONCURRENCY {
            let Some(path) = paths.next() else { break };
            let session = Arc::clone(&session);
            tasks.spawn(async move { session.client.project_merge_request_summaries(&path).await });
        }
        match tasks.join_next().await {
            Some(result) => all.extend(result.expect("task MR panic")?),
            None => break,
        }
    }
    // Waktu dari GraphQL selalu ISO 8601 UTC, jadi urutan string = urutan waktu.
    all.sort_by(|a: &MergeRequestSummary, b| b.updated_at.cmp(&a.updated_at));
    Ok(all)
}

#[tauri::command]
pub async fn get_merge_request(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<MergeRequest> {
    state.session().await?.client.merge_request(project_id, iid).await
}

#[tauri::command]
pub async fn get_merge_request_diffs(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Vec<DiffFile>> {
    state.session().await?.client.merge_request_diffs(project_id, iid).await
}

#[tauri::command]
pub async fn get_merge_request_discussions(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Vec<Discussion>> {
    state
        .session()
        .await?
        .client
        .merge_request_discussions(project_id, iid)
        .await
}

#[tauri::command]
pub async fn approve_merge_request(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<()> {
    state.session().await?.client.approve_merge_request(project_id, iid).await
}

#[tauri::command]
pub async fn get_merge_request_approvals(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Approvals> {
    state.session().await?.client.merge_request_approvals(project_id, iid).await
}

#[tauri::command]
pub async fn list_merge_request_commits(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Vec<Commit>> {
    state.session().await?.client.merge_request_commits(project_id, iid).await
}

#[tauri::command]
pub async fn list_merge_request_pipelines(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Vec<Pipeline>> {
    state.session().await?.client.merge_request_pipelines(project_id, iid).await
}

#[tauri::command]
pub async fn merge_merge_request(state: State<'_, AppState>, project_id: u64, iid: u64) -> AppResult<()> {
    state.session().await?.client.merge_merge_request(project_id, iid).await
}

#[tauri::command]
pub async fn reply_merge_request_discussion(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
    discussion_id: String,
    body: String,
) -> AppResult<()> {
    state
        .session()
        .await?
        .client
        .reply_to_discussion(project_id, iid, &discussion_id, &body)
        .await
}

#[tauri::command]
pub async fn resolve_merge_request_discussion(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
    discussion_id: String,
    resolved: bool,
) -> AppResult<()> {
    state
        .session()
        .await?
        .client
        .resolve_discussion(project_id, iid, &discussion_id, resolved)
        .await
}
