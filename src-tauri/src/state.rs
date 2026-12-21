//! State aplikasi yang dibagi ke semua command lewat `tauri::State`.

use std::sync::Arc;

use tokio::sync::RwLock;

use crate::error::{AppError, AppResult};
use crate::gitlab::{GitLabClient, User};

/// Sesi login aktif: client GitLab dan user pemilik token.
pub struct Session {
    pub client: GitLabClient,
    pub user: User,
}

#[derive(Default)]
pub struct AppState {
    session: RwLock<Option<Arc<Session>>>,
}

impl AppState {
    /// Sesi aktif, atau `NotAuthenticated` jika belum login.
    pub async fn session(&self) -> AppResult<Arc<Session>> {
        self.session
            .read()
            .await
            .clone()
            .ok_or(AppError::NotAuthenticated)
    }

    pub async fn set_session(&self, session: Session) {
        *self.session.write().await = Some(Arc::new(session));
    }

    pub async fn clear_session(&self) {
        *self.session.write().await = None;
    }
}
