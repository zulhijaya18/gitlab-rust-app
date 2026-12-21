//! Akses GitLab REST API v4. Token hanya hidup di sisi Rust.

mod client;
mod graphql;
mod models;

pub use client::GitLabClient;
pub use graphql::MergeRequestSummary;
pub use models::*;
