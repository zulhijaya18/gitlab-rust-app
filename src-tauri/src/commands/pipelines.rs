use tauri::State;

use crate::error::AppResult;
use crate::gitlab::{Job, Pipeline};
use crate::state::AppState;

#[tauri::command]
pub async fn list_pipelines(state: State<'_, AppState>, project_id: u64) -> AppResult<Vec<Pipeline>> {
    state.session().await?.client.pipelines(project_id).await
}

#[tauri::command]
pub async fn list_pipeline_jobs(
    state: State<'_, AppState>,
    project_id: u64,
    pipeline_id: u64,
) -> AppResult<Vec<Job>> {
    state.session().await?.client.pipeline_jobs(project_id, pipeline_id).await
}

#[tauri::command]
pub async fn get_job_log(state: State<'_, AppState>, project_id: u64, job_id: u64) -> AppResult<String> {
    state.session().await?.client.job_log(project_id, job_id).await
}

#[tauri::command]
pub async fn retry_job(state: State<'_, AppState>, project_id: u64, job_id: u64) -> AppResult<Job> {
    state.session().await?.client.retry_job(project_id, job_id).await
}
