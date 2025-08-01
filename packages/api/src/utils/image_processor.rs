use deadpool_postgres::Pool;
use image::ImageReader;
use std::path::Path;
use std::sync::Arc;
use tracing::{error, info};
use uuid::Uuid;

pub async fn generate_thumbnail(
    db_pool: Arc<Pool>,
    media_id: Uuid,
    file_path: &str,
    mime_type: &str,
) -> Result<(), String> {
    // Only process image files
    if !mime_type.starts_with("image/") {
        return Ok(());
    }

    info!("Generating thumbnail for media {}", media_id);

    // Read the image file
    let img = ImageReader::open(file_path)
        .map_err(|e| format!("Failed to open image: {e}"))?
        .decode()
        .map_err(|e| format!("Failed to decode image: {e}"))?;

    // Generate 250x250 thumbnail
    let thumbnail = img.thumbnail(250, 250);

    // Create thumbnail path
    let original_path = Path::new(file_path);
    let thumbnail_filename = format!(
        "thumb_{}",
        original_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("unknown")
    );
    let thumbnail_path = original_path
        .parent()
        .unwrap_or(Path::new(""))
        .join(thumbnail_filename);

    // Save thumbnail
    thumbnail
        .save(&thumbnail_path)
        .map_err(|e| format!("Failed to save thumbnail: {e}"))?;

    // Update database with thumbnail path
    let thumbnail_path_str = thumbnail_path.to_string_lossy().to_string();
    update_media_thumbnail(db_pool, media_id, &thumbnail_path_str).await?;

    info!(
        "Thumbnail generated for media {}: {}",
        media_id, thumbnail_path_str
    );
    Ok(())
}

pub async fn generate_blurhash(
    db_pool: Arc<Pool>,
    media_id: Uuid,
    file_path: &str,
) -> Result<String, String> {
    info!("Generating blurhash for media {}", media_id);

    // Read and decode the image
    let img = ImageReader::open(file_path)
        .map_err(|e| format!("Failed to open image: {e}"))?
        .decode()
        .map_err(|e| format!("Failed to decode image: {e}"))?;

    // Resize to a smaller size for blurhash calculation (for performance)
    let small_img = img.resize(32, 32, image::imageops::FilterType::Lanczos3);
    let rgb_img = small_img.to_rgb8();

    // Generate blurhash
    let (width, height) = rgb_img.dimensions();
    let blurhash = blurhash::encode(
        4, // x_components
        3, // y_components
        width,
        height,
        rgb_img.as_raw(),
    )
    .map_err(|e| format!("Failed to generate blurhash: {e}"))?;

    // Update database with blurhash
    update_media_blurhash(db_pool, media_id, &blurhash).await?;

    info!("Blurhash generated for media {}: {}", media_id, blurhash);
    Ok(blurhash)
}

async fn update_media_thumbnail(
    db_pool: Arc<Pool>,
    media_id: Uuid,
    thumbnail_path: &str,
) -> Result<(), String> {
    let db = db_pool.get().await.map_err(|e| {
        error!("Database connection failed: {}", e);
        format!("Database connection failed: {e}")
    })?;

    db.execute(
        "UPDATE task_media SET thumbnail_path = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        &[&thumbnail_path, &media_id],
    )
    .await
    .map_err(|e| {
        error!("Failed to update thumbnail path: {}", e);
        format!("Failed to update thumbnail path: {e}")
    })?;

    Ok(())
}

async fn update_media_blurhash(
    db_pool: Arc<Pool>,
    media_id: Uuid,
    blurhash: &str,
) -> Result<(), String> {
    let db = db_pool.get().await.map_err(|e| {
        error!("Database connection failed: {}", e);
        format!("Database connection failed: {e}")
    })?;

    db.execute(
        "UPDATE task_media SET blurhash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        &[&blurhash, &media_id],
    )
    .await
    .map_err(|e| {
        error!("Failed to update blurhash: {}", e);
        format!("Failed to update blurhash: {e}")
    })?;

    Ok(())
}
