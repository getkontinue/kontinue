use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct Workspace {
    pub id: i32,
    pub name: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Workspace {
    fn table_definition() -> String {
        create_table(
            "workspaces",
            vec![
                ("id", "INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY"),
                ("name", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
