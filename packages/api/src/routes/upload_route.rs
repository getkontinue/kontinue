use axum::{
    Json,
    extract::{DefaultBodyLimit, Path, State},
};
use jsonwebtoken::{DecodingKey, Validation, decode};

use crate::{
    SharedState,
    schemas::TaskMediaResponse,
    utils::{errors::AppError, storage::UploadToken},
};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

pub fn get_upload_routes(_state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(upload_via_signed_url))
        .layer(DefaultBodyLimit::max(50 * 1024 * 1024)) // Limit to 50MB
}

#[utoipa::path(
    put,
    path = "/{token}",
    tag = "Upload",
    params(("token" = String, Path, description = "JWT upload token")),
    description = "Upload file using a signed JWT token (local storage only).",
    request_body(content = Vec<u8>, description = "File data", content_type = "application/octet-stream"),
    responses(
        (status = 201, body = TaskMediaResponse, description = "File uploaded successfully"),
        (status = 400, description = "Invalid token or file data"),
        (status = 401, description = "Invalid or expired token")
    )
)]
async fn upload_via_signed_url(
    State(state): State<SharedState>,
    Path(token): Path<String>,
    body: axum::body::Bytes,
) -> Result<Json<TaskMediaResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Decode and validate JWT token
    let secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());

    let token_data = decode::<UploadToken>(
        &token,
        &DecodingKey::from_secret(secret.as_ref()),
        &Validation::default(),
    )
    .map_err(|e| {
        tracing::error!("Failed to decode upload token: {}", e);
        AppError::Unauthorized("Invalid or expired upload token")
    })?;

    let claims = token_data.claims;
    let file_data = body.to_vec();

    if file_data.is_empty() {
        return Err(AppError::BadRequest("No file data provided"));
    }

    println!("Received upload for task ID: {}", claims.task_id);

    let task_row = db
        .query_one("SELECT wid FROM tasks WHERE id = $1", &[&claims.task_id])
        .await
        .map_err(|_| AppError::NotFound("Task not found"))?;

    let wid: Uuid = task_row.get("wid");

    // Determine file type and mime type
    let mime_type = &claims.file_type;
    let file_type = if mime_type.starts_with("image/") {
        "image"
    } else {
        "file"
    };

    // Extract original filename from the token's file_name field (which contains the full path)
    let original_filename = std::path::Path::new(&claims.file_name)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("unknown");

    let file_size = file_data.len() as i64;

    // Store file using storage driver
    let file_path = state
        .storage
        .store(&file_data, original_filename, claims.task_id)
        .await
        .map_err(|e| {
            tracing::error!("Failed to store file: {:?}", e);
            AppError::InternalServerError("Failed to store file")
        })?;

    // Save media record to database
    let row = db
        .query_one(
            "INSERT INTO task_media (task_id, wid, file_name, file_path, file_type, mime_type, file_size)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *",
            &[
                &claims.task_id,
                &wid,
                &original_filename,
                &file_path,
                &file_type,
                &mime_type,
                &file_size,
            ],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to save media record: {}", e);
            AppError::InternalServerError("Failed to save media record")
        })?;

    let media = TaskMediaResponse {
        id: row.get("id"),
        task_id: row.get("task_id"),
        file_name: row.get("file_name"),
        file_path: row.get("file_path"),
        file_type: row.get("file_type"),
        mime_type: row.get("mime_type"),
        file_size: row.get("file_size"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    };

    Ok(Json(media))
}
