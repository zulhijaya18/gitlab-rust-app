//! Simpan dan baca kredensial di keychain sistem.
//!
//! Disimpan sebagai satu entri JSON: URL instance dan token.
//! Token tidak pernah dikirim ke JavaScript.

use keyring::Entry;
use serde::{Deserialize, Serialize};

use crate::error::AppResult;

const SERVICE: &str = "glab-rust";
const ACCOUNT: &str = "default";

#[derive(Serialize, Deserialize)]
pub struct Credentials {
    pub base_url: String,
    pub token: String,
}

fn entry() -> AppResult<Entry> {
    Ok(Entry::new(SERVICE, ACCOUNT)?)
}

pub fn save(credentials: &Credentials) -> AppResult<()> {
    entry()?.set_password(&serde_json::to_string(credentials)?)?;
    Ok(())
}

/// `None` jika belum pernah login di mesin ini.
pub fn load() -> AppResult<Option<Credentials>> {
    match entry()?.get_password() {
        Ok(raw) => Ok(Some(serde_json::from_str(&raw)?)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(err) => Err(err.into()),
    }
}

pub fn delete() -> AppResult<()> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(err) => Err(err.into()),
    }
}
