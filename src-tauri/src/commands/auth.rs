use tauri::State;

use crate::error::AppResult;
use crate::gitlab::{GitLabClient, User};
use crate::state::{AppState, Session};
use crate::storage::keychain::{self, Credentials};

/// Login dengan URL instance dan Personal Access Token.
/// Token dicek ke `GET /user`, lalu disimpan di keychain.
#[tauri::command]
pub async fn login(state: State<'_, AppState>, base_url: String, token: String) -> AppResult<User> {
    let client = GitLabClient::new(&base_url, token.clone())?;
    let user = client.current_user().await?;
    keychain::save(&Credentials { base_url: client.base_url().to_string(), token })?;
    state.set_session(Session { client }).await;
    Ok(user)
}

/// Pulihkan sesi dari keychain saat aplikasi dibuka.
/// `None` jika belum ada kredensial tersimpan.
#[tauri::command]
pub async fn restore_session(state: State<'_, AppState>) -> AppResult<Option<User>> {
    let Some(credentials) = keychain::load()? else {
        return Ok(None);
    };
    let client = GitLabClient::new(&credentials.base_url, credentials.token)?;
    let user = client.current_user().await?;
    state.set_session(Session { client }).await;
    Ok(Some(user))
}

#[tauri::command]
pub async fn logout(state: State<'_, AppState>) -> AppResult<()> {
    // Hapus sesi di memori dulu, supaya tetap logout walau keychain gagal.
    state.clear_session().await;
    keychain::delete()?;
    Ok(())
}
