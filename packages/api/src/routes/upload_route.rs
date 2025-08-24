use axum::{
    Extension, Json,
    extract::{DefaultBodyLimit, Path, State},
    http::{StatusCode, header},
    middleware::from_fn_with_state,
    response::{IntoResponse, Response},
};
use jsonwebtoken::{DecodingKey, Validation, decode};
use uuid::Uuid;

use crate::{
    SharedState,
    middlewares::auth::SessionUser,
    row_ext::RowExt,
    schemas::job_schema::JobType,
    utils::{errors::AppError, storage::UploadToken},
};
use crate::{
    middlewares,
    schemas::{job_schema::MediaJobData, note_media_schema::NoteMediaResponse},
};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

pub fn get_upload_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .merge(
            OpenApiRouter::new()
                .routes(routes!(upload_via_signed_url))
                .layer(DefaultBodyLimit::max(50 * 1024 * 1024)), // Limit to 50MB
        )
        .merge(
            OpenApiRouter::new()
                .routes(routes!(finish_upload))
                .routes(routes!(fail_upload))
                .routes(routes!(download_file))
                .route_layer(from_fn_with_state(state.clone(), middlewares::auth)),
        )
}

#[utoipa::path(
    get,
    path = "/download/{*file_key}",
    tag = "Upload",
    params(("file_key" = String, Path, description = "File key to download")),
    description = "Download a media file by its key.",
    responses(
        (status = 200, description = "File downloaded successfully"),
        (status = 403, description = "Access denied"),
        (status = 404, description = "File not found"),
        (status = 500, description = "Internal server error")
    )
)]
async fn download_file(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(file_key): Path<String>,
) -> Result<Response, AppError> {
    let db = state.db.get().await.unwrap();

    let row = db
        .query_one(
            "SELECT file_path, file_type, mime_type, file_size FROM note_media WHERE (file_path = $1 OR thumbnail_path = $1) AND wid = $2",
            &[&file_key, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to query media: {:?}", e);
            AppError::InternalServerError("Failed to query media")
        })?;

    let file_data = state.storage.load(&file_key).await.map_err(|e| {
        tracing::error!("Failed to load file from storage: {:?}", e);
        AppError::InternalServerError("Failed to load file")
    })?;

    let mime_type = row
        .get_string("mime_type")
        .map_err(|_| AppError::InternalServerError("Failed to get mime type from database"))?;

    // Create response with proper headers
    let mut response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime_type)
        .header(header::CONTENT_LENGTH, file_data.len());

    // Add security headers
    response = response
        .header("X-Content-Type-Options", "nosniff")
        .header("X-Frame-Options", "DENY");

    let response = response
        .body(axum::body::Body::from(file_data))
        .map_err(|e| {
            tracing::error!("Failed to create response: {}", e);
            AppError::InternalServerError("Failed to create response")
        })?;

    Ok(response)
}

#[utoipa::path(
    post,
    path = "/finish/{id}",
    tag = "Upload",
    params(("id" = Uuid, Path, description = "Media ID")),
    description = "Indicate that the upload is complete for a media file.",
    responses(
        (status = 201, body = NoteMediaResponse, description = "File uploaded successfully"),
        (status = 400, description = "Invalid token or file data"),
        (status = 401, description = "Invalid or expired token")
    )
)]
async fn finish_upload(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<Json<()>, AppError> {
    let db = state.db.get().await.unwrap();

    let row = db.query_one(
        "UPDATE note_media SET status = 'processing' WHERE id = $1 AND wid = $2 RETURNING file_path, file_type, mime_type",
        &[&id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update media status: {:?}", e);
        AppError::InternalServerError("Failed to update media status")
    })?;

    let file_type = row
        .get_string("file_type")
        .map_err(|_| AppError::InternalServerError("Failed to get file type from database"))?;
    let file_path = row
        .get_string("file_path")
        .map_err(|_| AppError::InternalServerError("Failed to get file path from database"))?;
    let mime_type = row
        .get_string("mime_type")
        .map_err(|_| AppError::InternalServerError("Failed to get mime type from database"))?;

    // Create background jobs for image processing if it's an image
    if file_type == "image" {
        let job_data = MediaJobData {
            file_path: file_path.clone(),
            mime_type: Some(mime_type.clone()),
        };
        let job_data_json = serde_json::to_value(&job_data).map_err(|e| {
            tracing::error!("Failed to serialize job data: {}", e);
            AppError::InternalServerError("Failed to serialize job data")
        })?;

        // Create thumbnail generation job
        if let Err(e) = state
            .job_queue
            .create_job(
                user.wid,
                JobType::GenerateThumbnail,
                id,
                job_data_json.clone(),
            )
            .await
        {
            tracing::warn!("Failed to create thumbnail job: {}", e);
        }
    }

    Ok(Json(()))
}

#[utoipa::path(
    post,
    path = "/fail/{id}",
    tag = "Upload",
    params(("id" = Uuid, Path, description = "Media ID")),
    description = "Indicate that the upload has failed for a media file.",
    responses(
        (status = 201, description = "File upload failed"),
        (status = 400, description = "Invalid token or file data"),
        (status = 401, description = "Invalid or expired token")
    )
)]
async fn fail_upload(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<Json<()>, AppError> {
    let db = state.db.get().await.unwrap();

    db.execute(
        "DELETE FROM note_media WHERE id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to delete media: {:?}", e);
        AppError::InternalServerError("Failed to delete media")
    })?;

    Ok(Json(()))
}

#[utoipa::path(
    put,
    path = "/store/{token}",
    tag = "Upload",
    params(("token" = String, Path, description = "JWT upload token")),
    description = "Upload file using a signed JWT token (local storage only).",
    request_body(content = Vec<u8>, description = "File data", content_type = "application/octet-stream"),
    responses(
        (status = 201, body = NoteMediaResponse, description = "File uploaded successfully"),
        (status = 400, description = "Invalid token or file data"),
        (status = 401, description = "Invalid or expired token")
    )
)]
async fn upload_via_signed_url(
    State(state): State<SharedState>,
    Path(token): Path<String>,
    body: axum::body::Bytes,
) -> Result<Json<()>, AppError> {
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

    // Store file using storage driver
    let _file_path = state
        .storage
        .store(
            &std::path::Path::new(&claims.file_key).to_path_buf(),
            &file_data,
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to store file: {:?}", e);
            AppError::InternalServerError("Failed to store file")
        })?;

    Ok(Json(()))
}
