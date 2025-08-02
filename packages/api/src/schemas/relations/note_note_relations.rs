use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct NoteNoteRelation {
    pub wid: Uuid,
    pub id: Uuid,
    pub note_id: Uuid,
    pub related_note_id: Uuid,
    pub relation_type: String,
    pub created_at: DateTime<Utc>,
}

impl Schema for NoteNoteRelation {
    fn table_definition() -> String {
        create_table(
            "note_note_relations",
            vec![
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "note_id",
                    "UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE",
                ),
                (
                    "related_note_id",
                    "UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE",
                ),
                ("relation_type", "TEXT NOT NULL"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
            ],
        )
    }
}
