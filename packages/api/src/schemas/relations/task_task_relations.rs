use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct TaskTaskRelation {
    pub wid: Uuid,
    pub id: Uuid,
    pub task_id: Uuid,
    pub related_task_id: Uuid,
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
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "task_id",
                    "UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                (
                    "related_task_id",
                    "UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE",
                ),
                ("relation_type", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
