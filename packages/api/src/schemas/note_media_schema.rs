use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use tokio_postgres::types::{FromSql, ToSql};
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(Debug, Clone, FromSql, ToSql, Serialize, Deserialize, utoipa::ToSchema)]
#[postgres(name = "media_status", rename_all = "snake_case")]
pub enum MediaStatus {
    #[serde(rename = "pending")]
    Pending,
    #[serde(rename = "uploading")]
    Uploading,
    #[serde(rename = "processing")]
    Processing,
    #[serde(rename = "completed")]
    Completed,
    #[serde(rename = "failed")]
    Failed,
}

impl MediaStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            MediaStatus::Pending => "pending",
            MediaStatus::Uploading => "uploading",
            MediaStatus::Processing => "processing",
            MediaStatus::Completed => "completed",
            MediaStatus::Failed => "failed",
        }
    }
}
#[derive(ToSchema, Serialize)]
pub struct NoteMedia {
    pub id: Uuid,
    pub note_id: Uuid,
    pub wid: Uuid,
    pub file_name: String,
    pub file_path: String,
    pub status: MediaStatus,
    pub file_type: String, // "image" or "file"
    pub mime_type: String,
    pub file_size: i64,
    pub blurhash: Option<String>,
    pub thumbnail_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(ToSchema, Serialize)]
pub struct NoteMediaRequest {
    pub file_name: String,
    pub file_type: String,
    pub mime_type: String,
}

#[derive(ToSchema, Serialize)]
pub struct NoteMediaResponse {
    pub id: Uuid,
    pub note_id: Uuid,
    pub file_name: String,
    pub file_type: String,
    pub mime_type: String,
    pub status: MediaStatus,
    pub file_url: String,
    pub file_size: i64,
    pub blurhash: Option<String>,
    pub thumbnail_url: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for NoteMedia {
    fn table_definition() -> String {
        create_table(
            "note_media",
            vec![
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "note_id",
                    "UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE",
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
                ("status", "media_status NOT NULL DEFAULT 'pending'"),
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
