use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct ProjectLane {
    pub wid: i32,
    pub project_id: i32,
    pub id: i32,
    pub lane_order: i32,
    pub title: String,
    pub description: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for ProjectLane {
    fn table_definition() -> String {
        create_table(
            "project_lanes",
            vec![
                (
                    "wid",
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                (
                    "project_id",
                    "INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("lane_order", "INTEGER NOT NULL"),
                ("title", "TEXT NOT NULL"),
                ("description", "TEXT NOT NULL"),
                ("color", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
