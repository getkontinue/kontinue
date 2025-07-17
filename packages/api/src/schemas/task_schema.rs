use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct RepeatInterval {
    pub minutes: i32,
    pub hours: i32,
    pub days: i32,
    pub weeks: i32,
    pub months: i32,
    pub years: i32,
}

#[derive(ToSchema, Serialize)]
pub struct Task {
    pub wid: i32,
    pub id: i32,
    pub title: String,
    pub description: String,
    pub completed: bool,
    pub priority: i8,
    pub repeat_interval: Option<RepeatInterval>,
    pub start_date: DateTime<Utc>,
    pub end_date: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Task {
    fn table_definition() -> String {
        create_table(
            "tasks",
            vec![
                ("wid", "INTEGER NOT NULL REFERENCES workspaces(id)"),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("title", "TEXT NOT NULL"),
                ("description", "TEXT NOT NULL"),
                ("completed", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("priority", "INTEGER NOT NULL"),
                ("repeat_interval", "JSONB"),
                ("start_date", "TIMESTAMPTZ NOT NULL"),
                ("end_date", "TIMESTAMPTZ NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
