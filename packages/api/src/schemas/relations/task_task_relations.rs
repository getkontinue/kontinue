use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct TaskTaskRelation {
    pub wid: i32,
    pub task_id: i32,
    pub related_task_id: i32,
    pub id: i32,
    pub relation_type: String,
    pub created_at: DateTime<Utc>,
}

impl Schema for TaskTaskRelation {
    fn table_definition() -> String {
        create_table(
            "task_task_relations",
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
                    "related_task_id",
                    "INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                ("relation_type", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
