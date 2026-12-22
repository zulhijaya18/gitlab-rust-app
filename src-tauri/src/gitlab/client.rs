//! HTTP client GitLab: `reqwest` + header `PRIVATE-TOKEN`.
//!
//! Satu method per endpoint. Command memanggil method ini, bukan URL mentah.

use reqwest::{Method, RequestBuilder, Response};
use serde::de::DeserializeOwned;

use super::graphql::{
    self, GraphQlResponse, MergeRequestSummary, MergeRequestsData, ProjectMergeRequestsData,
};
use super::models::*;
use crate::error::{AppError, AppResult};

const PER_PAGE: u32 = 50;
/// Batas file diff per MR, supaya MR raksasa tidak memenuhi RAM.
pub const MAX_DIFF_FILES: usize = 300;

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

    /// MR terbuka dari semua orang di satu project (maks. 50, terbaru di atas).
    pub async fn project_merge_request_summaries(&self, full_path: &str) -> AppResult<Vec<MergeRequestSummary>> {
        let data: ProjectMergeRequestsData =
            self.graphql(&graphql::project_merge_requests_query(full_path)).await?;
        Ok(data
            .project
            .map(|p| p.list.nodes.into_iter().map(Into::into).collect())
            .unwrap_or_default())
    }

    pub async fn merge_request(&self, project_id: u64, iid: u64) -> AppResult<MergeRequest> {
        self.get_json(&format!("/projects/{project_id}/merge_requests/{iid}"))
            .await
    }

    /// Semua file yang berubah, sampai `MAX_DIFF_FILES`.
    pub async fn merge_request_diffs(&self, project_id: u64, iid: u64) -> AppResult<Vec<DiffFile>> {
        let mut files: Vec<DiffFile> = Vec::new();
        for page in 1..=MAX_DIFF_FILES / PER_PAGE as usize {
            let part: Vec<DiffFile> = self
                .get_json(&format!(
                    "/projects/{project_id}/merge_requests/{iid}/diffs?per_page={PER_PAGE}&page={page}"
                ))
                .await?;
            let is_last = part.len() < PER_PAGE as usize;
            files.extend(part);
            if is_last {
                break;
            }
        }
        Ok(files)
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

    /// Buat thread baru: di sebuah baris diff, atau thread umum kalau `line` kosong.
    pub async fn create_discussion(
        &self,
        project_id: u64,
        iid: u64,
        body: &str,
        line: Option<(&DiffRefs, &DiffLineRef)>,
    ) -> AppResult<()> {
        let mut payload = serde_json::json!({ "body": body });
        if let Some((refs, line)) = line {
            let mut position = serde_json::json!({
                "position_type": "text",
                "base_sha": refs.base_sha,
                "start_sha": refs.start_sha,
                "head_sha": refs.head_sha,
                "old_path": line.old_path,
                "new_path": line.new_path,
            });
            if let Some(number) = line.old_line {
                position["old_line"] = number.into();
            }
            if let Some(number) = line.new_line {
                position["new_line"] = number.into();
            }
            payload["position"] = position;
        }
        let request = self
            .request(Method::POST, &format!("/projects/{project_id}/merge_requests/{iid}/discussions"))
            .json(&payload);
        self.execute(request).await.map(drop)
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

    /// Satu issue menurut path project, mis. "platform/web-app". Lewat endpoint daftar,
    /// karena hanya endpoint itu yang bisa mengembalikan label beserta warnanya.
    pub async fn issue(&self, project_path: &str, iid: u64) -> AppResult<Issue> {
        let found: Vec<Issue> = self
            .get_json(&format!(
                "/projects/{}/issues?with_labels_details=true&iids[]={iid}",
                encode(project_path)
            ))
            .await?;
        found.into_iter().next().ok_or_else(|| AppError::Api {
            status: 404,
            message: format!("Issue {project_path}#{iid} tidak ditemukan"),
        })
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

    /// Deskripsi terbaru di GitLab. Kosong dan tidak ada dianggap sama.
    pub async fn issue_description(&self, project_id: u64, iid: u64) -> AppResult<String> {
        let issue: serde_json::Value = self
            .get_json(&format!("/projects/{project_id}/issues/{iid}"))
            .await?;
        Ok(issue["description"].as_str().unwrap_or_default().to_string())
    }

    pub async fn update_issue_description(&self, project_id: u64, iid: u64, description: &str) -> AppResult<()> {
        let request = self
            .request(Method::PUT, &format!("/projects/{project_id}/issues/{iid}"))
            .json(&serde_json::json!({ "description": description }));
        self.execute(request).await.map(drop)
    }

    /// Nama label di project dengan huruf besar/kecil persis seperti di GitLab.
    /// Menambah label lewat API dengan nama yang salah huruf akan membuat label baru,
    /// jadi nama dicari dulu (termasuk label milik group induk).
    pub async fn resolve_label(&self, project_id: u64, wanted: &str) -> AppResult<String> {
        let labels: Vec<serde_json::Value> = self
            .get_json(&format!(
                "/projects/{project_id}/labels?include_ancestor_groups=true&per_page=100&search={}",
                encode(wanted)
            ))
            .await?;
        labels
            .iter()
            .filter_map(|l| l["name"].as_str())
            .find(|name| name.eq_ignore_ascii_case(wanted))
            .map(String::from)
            .ok_or_else(|| AppError::Api {
                status: 404,
                message: format!("Label \"{wanted}\" tidak ada di project ini"),
            })
    }

    /// Tambah/hapus label sekaligus, dan tutup issue kalau `close`.
    pub async fn update_issue_labels(
        &self,
        project_id: u64,
        iid: u64,
        add: &[String],
        remove: &[String],
        close: bool,
    ) -> AppResult<()> {
        let list = |names: &[String]| names.iter().map(|n| encode(n)).collect::<Vec<_>>().join(",");
        let mut query = Vec::new();
        if !add.is_empty() {
            query.push(format!("add_labels={}", list(add)));
        }
        if !remove.is_empty() {
            query.push(format!("remove_labels={}", list(remove)));
        }
        if close {
            query.push("state_event=close".to_string());
        }
        self.send(
            Method::PUT,
            &format!("/projects/{project_id}/issues/{iid}?{}", query.join("&")),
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

/// Percent-encoding untuk nilai query (mis. "bug/improvement" -> "bug%2Fimprovement").
fn encode(value: &str) -> String {
    value
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}
