//! HTTP client GitLab: `reqwest` + header `PRIVATE-TOKEN`.
//!
//! Satu method per endpoint. Command memanggil method ini, bukan URL mentah.

use reqwest::{Method, RequestBuilder, Response};
use serde::de::DeserializeOwned;

use super::models::*;
use crate::error::{AppError, AppResult};

const PER_PAGE: u32 = 50;

pub struct GitLabClient {
    http: reqwest::Client,
    base_url: String,
    token: String,
}

impl GitLabClient {
    pub fn new(base_url: &str, token: String) -> AppResult<Self> {
        let base_url = base_url.trim().trim_end_matches('/').to_string();
        if !(base_url.starts_with("https://") || base_url.starts_with("http://")) {
            return Err(AppError::InvalidUrl(base_url));
        }
        let http = reqwest::Client::builder()
            .user_agent(concat!("glab-rust/", env!("CARGO_PKG_VERSION")))
            .build()?;
        Ok(Self { http, base_url, token })
    }

    pub fn base_url(&self) -> &str {
        &self.base_url
    }

    // ---- User -------------------------------------------------------------

    pub async fn current_user(&self) -> AppResult<User> {
        self.get_json("/user").await
    }

    // ---- Merge requests ---------------------------------------------------

    pub async fn merge_requests(&self, query: &str) -> AppResult<Vec<MergeRequest>> {
        self.get_json(&format!("/merge_requests?state=opened&per_page={PER_PAGE}&{query}"))
            .await
    }

    pub async fn merge_request(&self, project_id: u64, iid: u64) -> AppResult<MergeRequest> {
        self.get_json(&format!("/projects/{project_id}/merge_requests/{iid}"))
            .await
    }

    pub async fn merge_request_diffs(&self, project_id: u64, iid: u64) -> AppResult<Vec<DiffFile>> {
        self.get_json(&format!(
            "/projects/{project_id}/merge_requests/{iid}/diffs?per_page={PER_PAGE}"
        ))
        .await
    }

    pub async fn merge_request_discussions(
        &self,
        project_id: u64,
        iid: u64,
    ) -> AppResult<Vec<Discussion>> {
        self.get_json(&format!(
            "/projects/{project_id}/merge_requests/{iid}/discussions?per_page={PER_PAGE}"
        ))
        .await
    }

    pub async fn approve_merge_request(&self, project_id: u64, iid: u64) -> AppResult<()> {
        self.send(Method::POST, &format!("/projects/{project_id}/merge_requests/{iid}/approve"))
            .await
            .map(drop)
    }

    // ---- Pipelines dan jobs ----------------------------------------------

    pub async fn pipelines(&self, project_id: u64) -> AppResult<Vec<Pipeline>> {
        self.get_json(&format!("/projects/{project_id}/pipelines?per_page={PER_PAGE}"))
            .await
    }

    pub async fn pipeline_jobs(&self, project_id: u64, pipeline_id: u64) -> AppResult<Vec<Job>> {
        self.get_json(&format!(
            "/projects/{project_id}/pipelines/{pipeline_id}/jobs?per_page={PER_PAGE}"
        ))
        .await
    }

    pub async fn job_log(&self, project_id: u64, job_id: u64) -> AppResult<String> {
        let response = self
            .send(Method::GET, &format!("/projects/{project_id}/jobs/{job_id}/trace"))
            .await?;
        Ok(response.text().await?)
    }

    pub async fn retry_job(&self, project_id: u64, job_id: u64) -> AppResult<Job> {
        let response = self
            .send(Method::POST, &format!("/projects/{project_id}/jobs/{job_id}/retry"))
            .await?;
        Ok(response.json().await?)
    }

    // ---- Issues -----------------------------------------------------------

    pub async fn issues_assigned_to_me(&self) -> AppResult<Vec<Issue>> {
        self.get_json(&format!(
            "/issues?scope=assigned_to_me&state=opened&per_page={PER_PAGE}"
        ))
        .await
    }

    // ---- Helper -----------------------------------------------------------

    fn request(&self, method: Method, path: &str) -> RequestBuilder {
        self.http
            .request(method, format!("{}/api/v4{path}", self.base_url))
            .header("PRIVATE-TOKEN", &self.token)
    }

    async fn get_json<T: DeserializeOwned>(&self, path: &str) -> AppResult<T> {
        Ok(self.send(Method::GET, path).await?.json().await?)
    }

    /// Kirim request dan ubah status non-2xx menjadi `AppError::Api`.
    async fn send(&self, method: Method, path: &str) -> AppResult<Response> {
        let response = self.request(method, path).send().await?;
        let status = response.status();
        if status.is_success() {
            return Ok(response);
        }
        let message = response
            .text()
            .await
            .unwrap_or_default()
            .chars()
            .take(300)
            .collect();
        Err(AppError::Api { status: status.as_u16(), message })
    }
}
