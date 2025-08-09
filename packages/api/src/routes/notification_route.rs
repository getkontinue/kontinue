use axum::{
    Extension, Json,
    extract::{Path, State},
    middleware::from_fn_with_state,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::{
    SharedState,
    middlewares::{self, auth::SessionUser},
    utils::errors::AppError,
};

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(list_notifications))
        .routes(routes!(mark_notification_seen))
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct NotificationResponse {
    pub id: Uuid,
    pub recipient_id: Uuid,
    pub subject: String,
    pub content: String,
    pub notification_type: String,
    pub path: Option<String>,
    pub data: Option<serde_json::Value>,
    pub sent: bool,
    pub sent_at: Option<DateTime<Utc>>,
    pub seen: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    get,
    path = "/",
    tag = "Notification",
    description = "List all notifications for the current user in the workspace.",
    responses((status = 200, body = [NotificationResponse], description = "List of notifications"))
)]
async fn list_notifications(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
) -> Result<Json<Vec<NotificationResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    let rows = db
        .query(
            "SELECT id, recipient_id, subject, content, notification_type, path, data, sent, sent_at, seen, created_at, updated_at
             FROM notifications 
             WHERE wid = $1 AND recipient_id = $2 
             ORDER BY created_at DESC",
            &[&user.wid, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list notifications: {e}");
            AppError::InternalServerError("Failed to list notifications")
        })?;

    let mut notifications = Vec::with_capacity(rows.len());
    for row in rows {
        notifications.push(NotificationResponse {
            id: row.get("id"),
            recipient_id: row.get("recipient_id"),
            subject: row.get("subject"),
            content: row.get("content"),
            notification_type: row.get("notification_type"),
            path: row.get("path"),
            data: row.get("data"),
            sent: row.get("sent"),
            sent_at: row.get("sent_at"),
            seen: row.get("seen"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }

    Ok(Json(notifications))
}

#[utoipa::path(
    put,
    path = "/{id}/seen",
    tag = "Notification",
    description = "Mark a notification as seen.",
    params(
        ("id" = Uuid, Path, description = "Notification ID")
    ),
    responses(
        (status = 200, description = "Notification marked as seen"),
        (status = 404, description = "Notification not found")
    )
)]
async fn mark_notification_seen(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();

    let result = db
        .execute(
            "UPDATE notifications 
             SET seen = true, updated_at = NOW() 
             WHERE id = $1 AND wid = $2 AND recipient_id = $3",
            &[&id, &user.wid, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to mark notification as seen: {e}");
            AppError::InternalServerError("Failed to mark notification as seen")
        })?;

    if result == 0 {
        return Err(AppError::NotFound("Notification not found"));
    }

    Ok(())
}