use chrono::{DateTime, Utc};
use deadpool_postgres::Pool;
use serde_json::Value;
use uuid::Uuid;

use crate::utils::errors::AppError;

pub struct NotificationManager {
    pool: Pool,
}

impl NotificationManager {
    pub fn new(pool: Pool) -> Self {
        Self { pool }
    }

    pub async fn create_notification(
        &self,
        wid: Uuid,
        recipient_id: Uuid,
        subject: String,
        content: String,
        notification_type: String,
        path: Option<String>,
        data: Option<Value>,
    ) -> Result<Uuid, AppError> {
        let db = self.pool.get().await.map_err(|e| {
            tracing::error!("Failed to get database connection: {e}");
            AppError::InternalServerError("Database connection failed")
        })?;

        let row = db
            .query_one(
                "INSERT INTO notifications (wid, recipient_id, subject, content, notification_type, path, data) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7) 
                 RETURNING id",
                &[&wid, &recipient_id, &subject, &content, &notification_type, &path, &data],
            )
            .await
            .map_err(|e| {
                tracing::error!("Failed to create notification: {e}");
                AppError::InternalServerError("Failed to create notification")
            })?;

        let notification_id: Uuid = row.get("id");
        tracing::info!(
            "Created notification {} for user {} in workspace {}",
            notification_id,
            recipient_id,
            wid
        );

        Ok(notification_id)
    }

    pub async fn mark_notification_sent(
        &self,
        notification_id: Uuid,
        sent_at: DateTime<Utc>,
    ) -> Result<(), AppError> {
        let db = self.pool.get().await.map_err(|e| {
            tracing::error!("Failed to get database connection: {e}");
            AppError::InternalServerError("Database connection failed")
        })?;

        let result = db
            .execute(
                "UPDATE notifications SET sent = true, sent_at = $1, updated_at = NOW() WHERE id = $2",
                &[&sent_at, &notification_id],
            )
            .await
            .map_err(|e| {
                tracing::error!("Failed to mark notification as sent: {e}");
                AppError::InternalServerError("Failed to mark notification as sent")
            })?;

        if result == 0 {
            return Err(AppError::NotFound("Notification not found"));
        }

        tracing::info!(
            "Marked notification {} as sent at {}",
            notification_id,
            sent_at
        );
        Ok(())
    }
}

pub async fn create_notification(
    pool: &Pool,
    wid: Uuid,
    recipient_id: Uuid,
    subject: String,
    content: String,
    notification_type: String,
    path: Option<String>,
    data: Option<Value>,
) -> Result<Uuid, AppError> {
    let manager = NotificationManager::new(pool.clone());
    manager
        .create_notification(
            wid,
            recipient_id,
            subject,
            content,
            notification_type,
            path,
            data,
        )
        .await
}
