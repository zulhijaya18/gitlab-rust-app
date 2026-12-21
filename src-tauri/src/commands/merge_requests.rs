use serde::Deserialize;
use tauri::State;

use crate::error::AppResult;
use crate::gitlab::{DiffFile, Discussion, MergeRequest};
use crate::state::AppState;

/// Tab di layar Merge requests.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MrScope {
    Assigned,
    ReviewRequested,
    Created,
}

#[tauri::command]
pub async fn list_merge_requests(
    state: State<'_, AppState>,
    scope: MrScope,
) -> AppResult<Vec<MergeRequest>> {
    let session = state.session().await?;
    let query = match scope {
        MrScope::Assigned => "scope=assigned_to_me".to_string(),
        MrScope::ReviewRequested => format!("scope=all&reviewer_id={}", session.user.id),
        MrScope::Created => "scope=created_by_me".to_string(),
    };
    session.client.merge_requests(&query).await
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
