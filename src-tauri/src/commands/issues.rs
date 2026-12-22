use serde::Deserialize;
use tauri::State;

use crate::error::AppResult;
use crate::gitlab::{Issue, MergeRequest};
use crate::state::AppState;

/// Batas halaman (100 issue) per tab, supaya akun dengan riwayat panjang tidak menahan UI.
const MAX_PAGES: u32 = 10;

/// Tab di layar Issues.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IssueScope {
    Assigned,
    Created,
    Closed,
    /// Tab "Need to do". Data sama dengan `Assigned`; frontend menyaring labelnya.
    NeedToDo,
}

#[tauri::command]
pub async fn list_issues(
    state: State<'_, AppState>,
    scope: IssueScope,
    project_id: Option<u64>,
) -> AppResult<Vec<Issue>> {
    let session = state.session().await?;
    let client = &session.client;
    // Penyaring label tiap tab ada di frontend (issueText.ts, `matchesScope`), karena label
    // GitLab membedakan huruf besar/kecil di API tapi tidak di aplikasi. Server hanya
    // menyaring scope dan state, lalu semua halamannya diambil.
    match scope {
        IssueScope::Assigned | IssueScope::NeedToDo => {
            client
                .issues_all(project_id, "scope=assigned_to_me&state=opened&order_by=due_date&sort=asc", MAX_PAGES)
                .await
        }
        IssueScope::Created => {
            client
                .issues_all(project_id, "scope=created_by_me&state=opened&order_by=due_date&sort=asc", MAX_PAGES)
                .await
        }
        // Issue dengan label closed bisa berstatus opened maupun closed, jadi ambil semuanya.
        IssueScope::Closed => {
            client
                .issues_all(project_id, "scope=assigned_to_me&state=all&order_by=updated_at", MAX_PAGES)
                .await
        }
    }
}

#[tauri::command]
pub async fn get_issue(state: State<'_, AppState>, project_path: String, iid: u64) -> AppResult<Issue> {
    state.session().await?.client.issue(&project_path, iid).await
}

#[tauri::command]
pub async fn list_issue_related_merge_requests(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
) -> AppResult<Vec<MergeRequest>> {
    state
        .session()
        .await?
        .client
        .issue_related_merge_requests(project_id, iid)
        .await
}

#[tauri::command]
pub async fn add_issue_comment(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
    body: String,
) -> AppResult<()> {
    state.session().await?.client.add_issue_note(project_id, iid, &body).await
}

#[tauri::command]
pub async fn close_issue(state: State<'_, AppState>, project_id: u64, iid: u64) -> AppResult<()> {
    state.session().await?.client.close_issue(project_id, iid).await
}

/// Pindahkan status issue dengan menukar label. `add` adalah nama baku (dicocokkan ke label
/// project tanpa membedakan huruf), `remove` adalah nama label persis seperti di issue.
#[tauri::command]
pub async fn move_issue(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
    add: Vec<String>,
    remove: Vec<String>,
    close: bool,
) -> AppResult<()> {
    let session = state.session().await?;
    let mut resolved = Vec::with_capacity(add.len());
    for name in &add {
        resolved.push(session.client.resolve_label(project_id, name).await?);
    }
    session
        .client
        .update_issue_labels(project_id, iid, &resolved, &remove, close)
        .await
}

/// Simpan deskripsi hanya jika di GitLab masih sama dengan `base`, yaitu isi saat draf dibuat.
/// Kalau sudah diubah orang lain, tidak menyimpan dan mengembalikan isi terbarunya.
#[tauri::command]
pub async fn update_issue_description(
    state: State<'_, AppState>,
    project_id: u64,
    iid: u64,
    base: String,
    description: String,
) -> AppResult<Option<String>> {
    let session = state.session().await?;
    let latest = session.client.issue_description(project_id, iid).await?;
    if latest != base {
        return Ok(Some(latest));
    }
    session.client.update_issue_description(project_id, iid, &description).await?;
    Ok(None)
}
