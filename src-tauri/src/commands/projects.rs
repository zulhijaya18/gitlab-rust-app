use tauri::State;

use crate::error::AppResult;
use crate::gitlab::Project;
use crate::state::AppState;

/// Project berbintang untuk dropdown project di sidebar.
#[tauri::command]
pub async fn list_projects(state: State<'_, AppState>) -> AppResult<Vec<Project>> {
    state.session().await?.client.starred_projects().await
}
