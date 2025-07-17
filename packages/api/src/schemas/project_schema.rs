use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct Project {
    pub wid: i32,
    pub id: i32,
    pub title: String,
    pub description: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Project {
    fn table_definition() -> String {
        create_table(
            "projects",
            vec![
                ("wid", "INTEGER NOT NULL REFERENCES workspaces(id)"),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("title", "TEXT NOT NULL"),
                ("description", "TEXT NOT NULL"),
                ("color", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
