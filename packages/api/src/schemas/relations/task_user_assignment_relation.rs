use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct TaskUserAssignment {
    pub wid: Uuid,
    pub id: Uuid,
    pub task_id: Uuid,
    pub user_id: Uuid,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: Uuid,
}

impl Schema for TaskUserAssignment {
    fn table_definition() -> String {
        create_table(
            "task_user_assignments",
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
                    "user_id",
                    "UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("assigned_by", "UUID NOT NULL"),
            ],
        )
    }
}
