use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use utoipa::ToSchema;
use uuid::Uuid;

use crate::schemas::{Schema, create_table};

#[derive(ToSchema, Serialize)]
pub struct Notification {
    pub id: Uuid,
    pub wid: Uuid,
    pub recipient_id: Uuid,
    pub subject: String,
    pub content: String,
    pub notification_type: String,
    pub path: Option<String>,
    pub data: Option<Value>,
    pub sent: bool,
    pub sent_at: Option<DateTime<Utc>>,
    pub seen: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub in_app: bool,
    pub via_email: bool,
    pub via_push: bool,
    pub cta_text: Option<String>,
    pub cta_link: Option<String>,
}

#[derive(ToSchema, Deserialize)]
pub struct CreateNotificationRequest {
    pub recipient_id: Uuid,
    pub subject: String,
    pub content: String,
    pub notification_type: String,
    pub path: Option<String>,
    pub data: Option<Value>,
    pub in_app: Option<bool>,
    pub via_email: Option<bool>,
    pub via_push: Option<bool>,
    pub cta_text: Option<String>,
    pub cta_link: Option<String>,
}

impl Schema for Notification {
    fn table_definition() -> String {
        create_table(
            "notifications",
            vec![
                ("id", "UUID PRIMARY KEY DEFAULT gen_random_uuid()"),
                (
                    "wid",
                    "UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE",
                ),
                (
                    "recipient_id",
                    "UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE",
                ),
                ("subject", "TEXT NOT NULL"),
                ("content", "TEXT NOT NULL"),
                ("notification_type", "TEXT NOT NULL"),
                ("path", "TEXT"),
                ("data", "JSONB"),
                ("sent", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("sent_at", "TIMESTAMPTZ"),
                ("seen", "BOOLEAN NOT NULL DEFAULT FALSE"),
                ("created_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                ("updated_at", "TIMESTAMPTZ NOT NULL DEFAULT NOW()"),
                // Delivery flags
                ("in_app", "BOOLEAN NOT NULL DEFAULT TRUE"),
                ("via_email", "BOOLEAN NOT NULL DEFAULT TRUE"),
                ("via_push", "BOOLEAN NOT NULL DEFAULT TRUE"),
                // CTA fields for custom action buttons
                ("cta_text", "TEXT"),
                ("cta_link", "TEXT"),
            ],
        )
    }
}
