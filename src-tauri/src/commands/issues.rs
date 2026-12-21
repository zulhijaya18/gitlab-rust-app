use tauri::State;

use crate::error::AppResult;
use crate::gitlab::Issue;
use crate::state::AppState;

#[tauri::command]
pub async fn list_issues(state: State<'_, AppState>) -> AppResult<Vec<Issue>> {
    state.session().await?.client.issues_assigned_to_me().await
}
