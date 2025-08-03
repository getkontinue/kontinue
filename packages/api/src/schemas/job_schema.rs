use chrono::{DateTime, Utc};
use postgres_types::{FromSql, ToSql};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(Debug, Clone, FromSql, ToSql, Serialize, Deserialize, utoipa::ToSchema)]
#[postgres(name = "job_status", rename_all = "lowercase")]
pub enum JobStatus {
    #[serde(rename = "pending")]
    Pending,
    #[serde(rename = "running")]
    Running,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "failed")]
    Failed,
}

impl JobStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            JobStatus::Pending => "pending",
            JobStatus::Running => "running",
            JobStatus::Completed => "completed",
            JobStatus::Failed => "failed",
        }
    }
}

#[derive(Debug, Clone, FromSql, ToSql, Serialize, Deserialize, utoipa::ToSchema)]
#[postgres(name = "job_type", rename_all = "lowercase")]
pub enum JobType {
    #[serde(rename = "generate_thumbnail")]
    GenerateThumbnail,
}

#[derive(Debug, Clone, Serialize, Deserialize, utoipa::ToSchema)]
pub struct MediaJobData {
    pub file_path: String,
    pub mime_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, utoipa::ToSchema)]
pub struct JobRequest {
    pub job_type: JobType,
    pub entity_id: Uuid,
    pub job_data: serde_json::Value,
}

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct Job {
    pub wid: Uuid,
    pub id: Uuid,
    pub job_type: JobType,
    pub status: JobStatus,
    pub entity_id: Option<Uuid>, // For media_id, note_id, etc.
    pub job_data: Option<serde_json::Value>, // Additional job parameters
    pub result: Option<serde_json::Value>,
    pub error_message: Option<String>,
    pub created_at: DateTime<Utc>,
    pub started_at: Option<DateTime<Utc>>,
    pub finished_at: Option<DateTime<Utc>>,
}

impl Schema for Job {
    fn table_definition() -> String {
        create_table(
            "jobs",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                ("job_type", "job_type NOT NULL"),
                ("status", "job_status NOT NULL"),
                ("entity_id", "UUID"), // For media_id, note_id, etc.
                ("job_data", "JSON"),  // Additional job parameters
                ("result", "JSON"),
                ("error_message", "TEXT"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("started_at", "TIMESTAMPTZ"),
                ("finished_at", "TIMESTAMPTZ"),
            ],
        )
    }
}
