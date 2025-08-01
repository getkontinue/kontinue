use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct TaskMedia {
    pub id: Uuid,
    pub task_id: Uuid,
    pub wid: Uuid,
    pub file_name: String,
    pub file_path: String,
    pub file_type: String, // "image" or "file"
    pub mime_type: String,
    pub file_size: i64,
    pub blurhash: Option<String>,
    pub thumbnail_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(ToSchema, Serialize)]
pub struct TaskMediaRequest {
    pub file_name: String,
    pub file_type: String,
    pub mime_type: String,
}

#[derive(ToSchema, Serialize)]
pub struct TaskMediaResponse {
    pub id: Uuid,
    pub task_id: Uuid,
    pub file_name: String,
    pub file_type: String,
    pub file_url: String,
    pub mime_type: String,
    pub file_size: i64,
    pub blurhash: Option<String>,
    pub thumbnail_url: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for TaskMedia {
    fn table_definition() -> String {
        create_table(
            "task_media",
            vec![
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "task_id",
                    "UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("file_name", "TEXT NOT NULL"),
                ("file_path", "TEXT NOT NULL"),
                (
                    "file_type",
                    "TEXT NOT NULL CHECK (file_type IN ('image', 'file'))",
                ),
                ("mime_type", "TEXT NOT NULL"),
                ("file_size", "BIGINT NOT NULL"),
                ("blurhash", "TEXT NULL"),
                ("thumbnail_path", "TEXT NULL"),
                (
                    "created_at",
                    "TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP",
                ),
                (
                    "updated_at",
                    "TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP",
                ),
            ],
        )
    }
}
