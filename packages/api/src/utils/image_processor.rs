use deadpool_postgres::Pool;
use image::{ImageFormat, ImageReader};
use std::path::Path;
use std::sync::Arc;
use std::{io::Cursor, path::PathBuf};
use tracing::{error, info};
use uuid::Uuid;

use crate::utils::storage::StorageDriver;

pub async fn generate_thumbnail(
    wid: Uuid,
    db_pool: Arc<Pool>,
    storage: Arc<StorageDriver>,
    media_id: Uuid,
    file_path: &str,
    mime_type: &str,
) -> Result<(), String> {
    // Only process image files
    if !mime_type.starts_with("image/") {
        return Ok(());
    }

    println!("Generating thumbnail for media {}", file_path);

    info!("Generating thumbnail for media {}", media_id);

    // Load the image data from storage
    let image_data = storage.load(file_path).await.map_err(|e| {
        error!("Failed to load image from storage: {:?}", e);
        format!("Failed to load image from storage: {:?}", e)
    })?;

    // Read and decode the image from memory
    let img = ImageReader::new(Cursor::new(&image_data))
        .with_guessed_format()
        .map_err(|e| format!("Failed to read image format: {}", e))?
        .decode()
        .map_err(|e| format!("Failed to decode image: {}", e))?;

    // Generate 250x250 thumbnail
    let thumbnail = img.thumbnail(250, 250);

    // Create thumbnail filename
    let original_filename = Path::new(file_path)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("unknown");
    let thumbnail_filename = format!("thumb_{}", original_filename);

    // Encode thumbnail to bytes
    let mut thumbnail_data = Vec::new();
    let format = determine_image_format(mime_type);
    thumbnail
        .write_to(&mut Cursor::new(&mut thumbnail_data), format)
        .map_err(|e| format!("Failed to encode thumbnail: {}", e))?;

    let file_dir = Path::new(file_path).parent().unwrap();
    let thumbnail_path = file_dir.join(&thumbnail_filename);

    storage
        .store(&thumbnail_path, &thumbnail_data)
        .await
        .map_err(|e| {
            error!("Failed to store thumbnail: {:?}", e);
            format!("Failed to store thumbnail: {:?}", e)
        })?;

    // Update database with thumbnail path
    update_media_thumbnail(db_pool, media_id, &thumbnail_path).await?;

    info!(
        "Thumbnail generated for media {}: {}",
        media_id,
        thumbnail_path.to_str().unwrap_or("unknown")
    );
    Ok(())
}

pub async fn generate_blurhash(
    db_pool: Arc<Pool>,
    storage: Arc<StorageDriver>,
    media_id: Uuid,
    file_path: &str,
) -> Result<String, String> {
    info!("Generating blurhash for media {}", media_id);

    // Load the image data from storage
    let image_data = storage.load(file_path).await.map_err(|e| {
        error!("Failed to load image from storage: {:?}", e);
        format!("Failed to load image from storage: {:?}", e)
    })?;

    // Read and decode the image from memory
    let img = ImageReader::new(Cursor::new(&image_data))
        .with_guessed_format()
        .map_err(|e| format!("Failed to read image format: {}", e))?
        .decode()
        .map_err(|e| format!("Failed to decode image: {}", e))?;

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
    .map_err(|e| format!("Failed to generate blurhash: {}", e))?;

    // Update database with blurhash
    update_media_blurhash(db_pool, media_id, &blurhash).await?;

    info!("Blurhash generated for media {}: {}", media_id, blurhash);
    Ok(blurhash)
}

fn determine_image_format(mime_type: &str) -> ImageFormat {
    match mime_type {
        "image/png" => ImageFormat::Png,
        "image/jpeg" | "image/jpg" => ImageFormat::Jpeg,
        "image/webp" => ImageFormat::WebP,
        "image/gif" => ImageFormat::Gif,
        "image/bmp" => ImageFormat::Bmp,
        "image/tiff" => ImageFormat::Tiff,
        _ => ImageFormat::Jpeg, // Default to JPEG
    }
}

async fn update_media_thumbnail(
    db_pool: Arc<Pool>,
    media_id: Uuid,
    thumbnail_path: &PathBuf,
) -> Result<(), String> {
    let db = db_pool.get().await.map_err(|e| {
        error!("Database connection failed: {}", e);
        format!("Database connection failed: {}", e)
    })?;

    db.execute(
        "UPDATE task_media SET thumbnail_path = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        &[&thumbnail_path.to_str(), &media_id],
    )
    .await
    .map_err(|e| {
        error!("Failed to update thumbnail path: {}", e);
        format!("Failed to update thumbnail path: {}", e)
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
        format!("Database connection failed: {}", e)
    })?;

    db.execute(
        "UPDATE task_media SET blurhash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        &[&blurhash, &media_id],
    )
    .await
    .map_err(|e| {
        error!("Failed to update blurhash: {}", e);
        format!("Failed to update blurhash: {}", e)
    })?;

    Ok(())
}
