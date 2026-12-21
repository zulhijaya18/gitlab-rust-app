//! Akses GitLab REST API v4. Token hanya hidup di sisi Rust.

mod client;
mod models;

pub use client::GitLabClient;
pub use models::*;
