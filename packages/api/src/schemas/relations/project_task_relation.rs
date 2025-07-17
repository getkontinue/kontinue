use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct ProjectTask {
    pub wid: i32,
    pub project_id: i32,
    pub task_id: i32,
    pub id: i32,
    pub project_order: i32,
    pub project_lane_id: i32,
    pub project_lane_order: i32,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: i32,
}

impl Schema for ProjectTask {
    fn table_definition() -> String {
        create_table(
            "project_tasks",
            vec![
                (
                    "wid",
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                (
                    "project_id",
                    "INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE",
                ),
                ("project_order", "INTEGER NOT NULL"),
                (
                    "project_lane_id",
                    "INTEGER NOT NULL REFERENCES project_lanes(id)",
                ),
                ("project_lane_order", "INTEGER NOT NULL"),
                (
                    "task_id",
                    "INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("assigned_by", "INTEGER NOT NULL"),
            ],
        )
    }
}
