use chrono::{DateTime, Utc};
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct UserAvatar {
    pub id: Uuid,
    pub user_id: Uuid,
    pub file_name: String,
    pub file_type: String,
    pub file_size: i64,
    pub file_path: String,
    pub status: String, // 'uploading', 'completed', 'failed'
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for UserAvatar {
    fn table_definition() -> String {
        create_table(
            "user_avatars",
            vec![
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                ("user_id", "UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE"),
                ("file_name", "TEXT NOT NULL"),
                ("file_type", "TEXT NOT NULL"),
                ("file_size", "BIGINT NOT NULL"),
                ("file_path", "TEXT NOT NULL"),
                ("status", "TEXT NOT NULL DEFAULT 'uploading'"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}