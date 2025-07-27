use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct ProjectLane {
    pub wid: Uuid,
    pub id: Uuid,
    pub project_id: Uuid,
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
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "project_id",
                    "UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE",
                ),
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
