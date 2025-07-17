use chrono::{DateTime, Utc};

use crate::schemas::{Schema, create_table};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct User {
    pub id: i32,
    pub name: String,
    pub email: String,
    pub current_workspace: i32,
    pub email_verified: bool,
    pub email_verified_at: Option<DateTime<Utc>>,
    pub email_verification_token: Option<String>,
    pub email_change_token: Option<String>,
    pub password: String,
    pub avatar: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_seen_at: Option<DateTime<Utc>>,
}

impl Schema for User {
    fn table_definition() -> String {
        create_table(
            "users",
            vec![
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("name", "TEXT NOT NULL"),
                ("email", "TEXT NOT NULL"),
                ("email_verified", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("email_verified_at", "TIMESTAMPTZ"),
                ("email_verification_token", "TEXT"),
                ("email_change_token", "TEXT"),
                ("current_workspace", "INTEGER"),
                ("password", "TEXT NOT NULL"),
                ("avatar", "TEXT"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("last_seen_at", "TIMESTAMPTZ"),
            ],
        )
    }
}
