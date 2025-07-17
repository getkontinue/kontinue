use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct TaskUserAssignment {
    pub wid: i32,
    pub task_id: i32,
    pub user_id: i32,
    pub id: i32,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: i32,
}

impl Schema for TaskUserAssignment {
    fn table_definition() -> String {
        create_table(
            "task_user_assignments",
            vec![
                (
                    "wid",
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                (
                    "task_id",
                    "INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                (
                    "user_id",
                    "INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("assigned_by", "INTEGER NOT NULL"),
            ],
        )
    }
}
