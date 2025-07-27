use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct Label {
    pub wid: Uuid,
    pub id: Uuid,
    pub name: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Label {
    fn table_definition() -> String {
        create_table(
            "labels",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                ("name", "TEXT NOT NULL"),
                ("color", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
