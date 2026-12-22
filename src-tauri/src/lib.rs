//! Titik masuk Tauri: daftar modul, state, plugin, dan command.

mod agent;
mod commands;
mod error;
mod gitlab;
mod repo;
mod session;
mod state;
mod storage;
mod tray;

use commands::{agent as agent_commands, auth, issues, merge_requests, pipelines, projects, review, system};
use state::AppState;
use tauri::WindowEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState::default())
        .manage(agent::AgentRuns::default())
        .setup(|app| {
            tray::init(app.handle())?;
            Ok(())
        })
        // Tutup jendela utama = sembunyikan; app tetap hidup di menu bar.
        .on_window_event(|window, event| {
            if window.label() == tray::MAIN {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    tray::hide_main(window);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            auth::login,
            auth::restore_session,
            auth::logout,
            merge_requests::list_merge_requests,
            merge_requests::get_merge_request,
            merge_requests::get_merge_request_diffs,
            merge_requests::get_merge_request_discussions,
            merge_requests::approve_merge_request,
            merge_requests::get_merge_request_approvals,
            merge_requests::list_merge_request_commits,
            merge_requests::list_merge_request_pipelines,
            merge_requests::merge_merge_request,
            merge_requests::reply_merge_request_discussion,
            merge_requests::resolve_merge_request_discussion,
            pipelines::list_pipelines,
            pipelines::list_pipeline_jobs,
            pipelines::get_job_log,
            pipelines::retry_job,
            projects::list_projects,
            issues::list_issues,
            issues::get_issue,
            issues::list_issue_related_merge_requests,
            issues::add_issue_comment,
            issues::close_issue,
            issues::move_issue,
            issues::update_issue_description,
            agent_commands::list_agent_models,
            agent_commands::pick_repo_folder,
            agent_commands::check_repo_folder,
            agent_commands::draft_issue_description,
            agent_commands::cancel_agent,
            review::review_merge_request,
            review::comment_review_finding,
            agent_commands::create_issue_session,
            agent_commands::open_issue_session,
            system::memory_usage,
            system::open_in_main,
            system::quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
