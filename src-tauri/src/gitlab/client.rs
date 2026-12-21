//! HTTP client GitLab: `reqwest` + header `PRIVATE-TOKEN`.
//!
//! Satu method per endpoint. Command memanggil method ini, bukan URL mentah.

use reqwest::{Method, RequestBuilder, Response};
use serde::de::DeserializeOwned;

use super::graphql::{self, GraphQlResponse, MergeRequestSummary, MergeRequestsData};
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

    /// Daftar MR lewat GraphQL. `field` adalah koneksi di `currentUser`,
    /// mis. `assignedMergeRequests(state: opened, first: 50)`.
    pub async fn merge_request_summaries(&self, field: &str) -> AppResult<Vec<MergeRequestSummary>> {
        let data: MergeRequestsData = self.graphql(&graphql::merge_requests_query(field)).await?;
        Ok(data
            .current_user
            .map(|u| u.list.nodes.into_iter().map(Into::into).collect())
            .unwrap_or_default())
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

    pub async fn merge_request_approvals(&self, project_id: u64, iid: u64) -> AppResult<Approvals> {
        let raw: ApprovalsRaw = self
            .get_json(&format!("/projects/{project_id}/merge_requests/{iid}/approvals"))
            .await?;
        Ok(raw.into())
    }

    pub async fn merge_request_commits(&self, project_id: u64, iid: u64) -> AppResult<Vec<Commit>> {
        self.get_json(&format!(
            "/projects/{project_id}/merge_requests/{iid}/commits?per_page={PER_PAGE}"
        ))
        .await
    }

    pub async fn merge_request_pipelines(&self, project_id: u64, iid: u64) -> AppResult<Vec<Pipeline>> {
        self.get_json(&format!(
            "/projects/{project_id}/merge_requests/{iid}/pipelines?per_page={PER_PAGE}"
        ))
        .await
    }

    pub async fn merge_merge_request(&self, project_id: u64, iid: u64) -> AppResult<()> {
        self.send(Method::PUT, &format!("/projects/{project_id}/merge_requests/{iid}/merge"))
            .await
            .map(drop)
    }

    pub async fn reply_to_discussion(
        &self,
        project_id: u64,
        iid: u64,
        discussion_id: &str,
        body: &str,
    ) -> AppResult<()> {
        let request = self
            .request(
                Method::POST,
                &format!("/projects/{project_id}/merge_requests/{iid}/discussions/{discussion_id}/notes"),
            )
            .json(&serde_json::json!({ "body": body }));
        self.execute(request).await.map(drop)
    }

    pub async fn resolve_discussion(
        &self,
        project_id: u64,
        iid: u64,
        discussion_id: &str,
        resolved: bool,
    ) -> AppResult<()> {
        self.send(
            Method::PUT,
            &format!(
                "/projects/{project_id}/merge_requests/{iid}/discussions/{discussion_id}?resolved={resolved}"
            ),
        )
        .await
        .map(drop)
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

    // ---- Projects ---------------------------------------------------------

    /// Project yang diberi bintang oleh user, terbaru aktif di atas.
    pub async fn starred_projects(&self) -> AppResult<Vec<Project>> {
        self.get_json(
            "/projects?starred=true&simple=true&archived=false&order_by=last_activity_at&per_page=100",
        )
        .await
    }

    // ---- Issues -----------------------------------------------------------

    /// Issue lintas project, atau hanya di `project_id` jika diisi. Semua halaman (100 per halaman), berhenti di halaman terakhir atau `max_pages`.
    pub async fn issues_all(
        &self,
        project_id: Option<u64>,
        query: &str,
        max_pages: u32,
    ) -> AppResult<Vec<Issue>> {
        const PAGE_SIZE: usize = 100;
        let base = match project_id {
            Some(id) => format!("/projects/{id}/issues"),
            None => "/issues".to_string(),
        };
        let mut all = Vec::new();
        for page in 1..=max_pages {
            let batch: Vec<Issue> = self
                .get_json(&format!(
                    "{base}?with_labels_details=true&per_page={PAGE_SIZE}&page={page}&{query}"
                ))
                .await?;
            let full = batch.len() == PAGE_SIZE;
            all.extend(batch);
            if !full {
                break;
            }
        }
        Ok(all)
    }

    pub async fn issue_related_merge_requests(
        &self,
        project_id: u64,
        iid: u64,
    ) -> AppResult<Vec<MergeRequest>> {
        self.get_json(&format!(
            "/projects/{project_id}/issues/{iid}/related_merge_requests"
        ))
        .await
    }

    pub async fn add_issue_note(&self, project_id: u64, iid: u64, body: &str) -> AppResult<()> {
        let request = self
            .request(Method::POST, &format!("/projects/{project_id}/issues/{iid}/notes"))
            .json(&serde_json::json!({ "body": body }));
        self.execute(request).await.map(drop)
    }

    pub async fn close_issue(&self, project_id: u64, iid: u64) -> AppResult<()> {
        self.send(
            Method::PUT,
            &format!("/projects/{project_id}/issues/{iid}?state_event=close"),
        )
        .await
        .map(drop)
    }

    // ---- Helper -----------------------------------------------------------

    fn request(&self, method: Method, path: &str) -> RequestBuilder {
        self.http
            .request(method, format!("{}/api/v4{path}", self.base_url))
            .header("PRIVATE-TOKEN", &self.token)
    }

    async fn graphql<T: DeserializeOwned>(&self, query: &str) -> AppResult<T> {
        let request = self
            .http
            .post(format!("{}/api/graphql", self.base_url))
            .bearer_auth(&self.token)
            .json(&serde_json::json!({ "query": query }));
        let response: GraphQlResponse<T> = self.execute(request).await?.json().await?;
        if let Some(errors) = response.errors.filter(|e| !e.is_empty()) {
            let message = errors.into_iter().map(|e| e.message).collect::<Vec<_>>().join("; ");
            return Err(AppError::Api { status: 200, message });
        }
        response.data.ok_or(AppError::Api {
            status: 200,
            message: "GraphQL tidak mengembalikan data".into(),
        })
    }

    async fn get_json<T: DeserializeOwned>(&self, path: &str) -> AppResult<T> {
        Ok(self.send(Method::GET, path).await?.json().await?)
    }

    async fn send(&self, method: Method, path: &str) -> AppResult<Response> {
        self.execute(self.request(method, path)).await
    }

    /// Kirim request dan ubah status non-2xx menjadi `AppError::Api`.
    async fn execute(&self, request: RequestBuilder) -> AppResult<Response> {
        let response = request.send().await?;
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
