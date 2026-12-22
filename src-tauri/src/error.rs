//! Satu tipe error untuk seluruh aplikasi.
//!
//! Command Tauri mengembalikan `AppResult<T>`. Error dikirim ke React
//! sebagai string pesan, jadi UI cukup menampilkan `String(error)`.

use serde::{Serialize, Serializer};

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Belum login ke GitLab")]
    NotAuthenticated,

    #[error("URL GitLab tidak valid: {0}")]
    InvalidUrl(String),

    #[error("Gagal menghubungi GitLab: {0}")]
    Http(#[from] reqwest::Error),

    #[error("GitLab membalas {status}: {message}")]
    Api { status: u16, message: String },

    #[error("Keychain: {0}")]
    Keychain(#[from] keyring::Error),

    #[error("Ada commit baru di MR ini. Review lagi dulu, supaya komentar tidak menempel di baris yang salah")]
    OutdatedReview,

    /// Pesan sudah memuat nama agent.
    #[error("{0}")]
    Agent(String),

    #[error("Folder project: {0}")]
    Folder(String),

    #[error("Data sesi rusak: {0}")]
    Json(#[from] serde_json::Error),
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
