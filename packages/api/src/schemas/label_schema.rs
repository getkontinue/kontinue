use crate::schemas::{Schema, create_table};
use chrono::{DateTime, Utc};

#[derive(utoipa::ToSchema, serde::Serialize)]
pub struct Label {
    pub wid: i32,
    pub id: i32,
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
                    "INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("name", "TEXT NOT NULL"),
                ("color", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
