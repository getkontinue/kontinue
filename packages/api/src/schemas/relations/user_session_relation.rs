use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct UserSession {
    pub id: i32,
    pub user_id: i32,
    pub access_token: String,
    pub created_at: DateTime<Utc>,
    pub user_agent: String,
    pub ip_address: String,
}

impl Schema for UserSession {
    fn table_definition() -> String {
        create_table(
            "user_sessions",
            vec![
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                (
                    "user_id",
                    "INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("access_token", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("user_agent", "TEXT NOT NULL"),
                ("ip_address", "TEXT NOT NULL"),
            ],
        )
    }
}
