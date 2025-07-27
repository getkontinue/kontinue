use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct UserRole {
    pub wid: Uuid,
    pub id: Uuid,
    pub user_id: Uuid,
    pub role: String, // "owner", "admin", "projectManager", "member"
    pub assigned_at: DateTime<Utc>,
}

impl Schema for UserRole {
    fn table_definition() -> String {
        create_table(
            "user_roles",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "user_id",
                    "UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("role", "TEXT NOT NULL"),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
