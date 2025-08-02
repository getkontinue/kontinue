use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(Debug, Clone, Serialize, Deserialize, utoipa::ToSchema)]
pub enum NotePriority {
    #[serde(rename = "lowest")]
    Lowest,
    #[serde(rename = "lower")]
    Lower,
    #[serde(rename = "low")]
    Low,
    #[serde(rename = "default")]
    Default,
    #[serde(rename = "high")]
    High,
    #[serde(rename = "higher")]
    Higher,
    #[serde(rename = "highest")]
    Highest,
}

impl NotePriority {
    pub fn as_str(&self) -> &'static str {
        match self {
            NotePriority::Lowest => "lowest",
            NotePriority::Lower => "lower",
            NotePriority::Low => "low",
            NotePriority::Default => "default",
            NotePriority::High => "high",
            NotePriority::Higher => "higher",
            NotePriority::Highest => "highest",
        }
    }
}

#[derive(ToSchema, Serialize)]
pub struct RepeatInterval {
    pub minutes: i32,
    pub hours: i32,
    pub days: i32,
    pub weeks: i32,
    pub months: i32,
    pub years: i32,
}

#[derive(ToSchema, Serialize)]
pub struct Note {
    pub wid: Uuid,
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub description_json: serde_json::Value,
    pub completed: bool,
    pub priority: NotePriority,
    pub note_order: i32,
    pub repeat_interval: Option<RepeatInterval>,
    pub start_date: DateTime<Utc>,
    pub end_date: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Schema for Note {
    fn table_definition() -> String {
        create_table(
            "notes",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                ("title", "TEXT NOT NULL"),
                ("description", "TEXT NOT NULL DEFAULT ''"),
                ("description_json", "JSONB NOT NULL DEFAULT '{}'::jsonb"),
                ("completed", "BOOLEAN NOT NULL DEFAULT FALSE"),
                (
                    "priority",
                    "TEXT NOT NULL CHECK (priority IN ('lowest', 'lower', 'low', 'default', 'high', 'higher', 'highest')) DEFAULT 'default'",
                ),
                ("note_order", "INTEGER NOT NULL DEFAULT 0"),
                ("repeat_interval", "JSONB"),
                ("start_date", "TIMESTAMPTZ"),
                ("end_date", "TIMESTAMPTZ"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
