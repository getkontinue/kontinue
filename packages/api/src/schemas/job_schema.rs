use chrono::{DateTime, Utc};
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct Job {
    pub wid: Uuid,
    pub id: Uuid,
    pub job_type: String,
    pub status: String,
    pub result: Option<serde_json::Value>,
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
                ("job_type", "TEXT NOT NULL"),
                ("status", "TEXT NOT NULL"),
                ("result", "JSON"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("started_at", "TIMESTAMPTZ"),
                ("finished_at", "TIMESTAMPTZ"),
            ],
        )
    }
}
