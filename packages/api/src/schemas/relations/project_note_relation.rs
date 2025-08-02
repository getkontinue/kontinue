use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct ProjectNote {
    pub wid: Uuid,
    pub id: Uuid,
    pub project_id: Uuid,
    pub note_id: Uuid,
    pub project_lane_id: Uuid,
    pub project_lane_order: i32,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: Uuid,
}

impl Schema for ProjectNote {
    fn table_definition() -> String {
        create_table(
            "project_notes",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "project_id",
                    "UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE",
                ),
                (
                    "note_id",
                    "UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE",
                ),
                (
                    "project_lane_id",
                    "UUID NOT NULL REFERENCES project_lanes(id)",
                ),
                ("project_lane_order", "INTEGER NOT NULL"),
                ("assigned_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("assigned_by", "UUID NOT NULL"),
            ],
        )
    }
}
