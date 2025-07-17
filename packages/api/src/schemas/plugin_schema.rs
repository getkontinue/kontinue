use chrono::{DateTime, Utc};

use crate::schemas::{Schema, create_table};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct Plugin {
    pub wid: i32,
    pub id: i32,
    pub name: String,
    pub description: String,
    pub enabled: bool,
    pub data: serde_json::Value,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Plugin {
    fn table_definition() -> String {
        create_table(
            "plugins",
            vec![
                (
                    "wid",
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("name", "TEXT NOT NULL"),
                ("description", "TEXT NOT NULL"),
                ("enabled", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("data", "JSON NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
