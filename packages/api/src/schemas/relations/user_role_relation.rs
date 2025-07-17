use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct UserRole {
    pub wid: i32,
    pub user_id: i32,
    pub id: i32,
    pub role: String,
    pub assigned_at: DateTime<Utc>,
}

impl Schema for UserRole {
    fn table_definition() -> String {
        create_table(
            "user_roles",
            vec![
                (
                    "wid",
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                (
                    "user_id",
                    "INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("role", "TEXT NOT NULL"),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
