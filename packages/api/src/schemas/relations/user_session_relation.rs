use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct UserSession {
    pub session_id: Uuid,
    pub user_id: Uuid,
    pub access_token: String,
    pub created_at: DateTime<Utc>,
    pub user_agent: String,
    pub ip_address: String,
    pub last_seen_at: Option<DateTime<Utc>>,
}

impl Schema for UserSession {
    fn table_definition() -> String {
        create_table(
            "user_sessions",
            vec![
                ("session_id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "user_id",
                    "UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("access_token", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("user_agent", "TEXT NOT NULL"),
                ("ip_address", "TEXT NOT NULL"),
                ("last_seen_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
