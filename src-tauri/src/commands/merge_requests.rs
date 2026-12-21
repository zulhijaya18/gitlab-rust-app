use serde::Deserialize;
use tauri::State;

use crate::error::AppResult;
use crate::gitlab::{Approvals, Commit, DiffFile, Discussion, MergeRequest, MergeRequestSummary, Pipeline};
use crate::state::AppState;

/// Tab di layar Merge requests.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MrScope {
    Assigned,
    ReviewRequested,
    Created,
    Merged,
}

#[tauri::command]
pub async fn list_merge_requests(
    state: State<'_, AppState>,
    scope: MrScope,
    project_path: Option<String>,
) -> AppResult<Vec<MergeRequestSummary>> {
    let (connection, args) = match scope {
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
    state.session().await?.client.merge_request_summaries(&field).await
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
