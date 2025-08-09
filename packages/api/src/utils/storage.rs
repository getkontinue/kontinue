use chrono::{Duration, Utc};
use config::Config;
use jsonwebtoken::{EncodingKey, Header, encode};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io;
use std::path::PathBuf;
use uuid::Uuid;

#[derive(Debug)]
pub enum StorageError {
    IoError(io::Error),
    S3Error(String),
    ConfigError(String),
}

impl From<io::Error> for StorageError {
    fn from(err: io::Error) -> Self {
        StorageError::IoError(err)
    }
}

#[derive(Clone)]
pub enum StorageDriver {
    Local(LocalStorageDriver),
    S3(S3StorageDriver),
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct SignedUploadUrlResponse {
    pub media_id: Uuid,
    pub upload_url: String,
    pub method: String,
    pub headers: HashMap<String, String>,
}

#[derive(Serialize, Deserialize)]
pub struct UploadToken {
    pub file_key: String,
    pub file_type: String,
    pub exp: i64,
}

impl StorageDriver {
    pub async fn store(
        &self,
        file_key: &PathBuf,
        file_data: &Vec<u8>,
    ) -> Result<String, StorageError> {
        match self {
            StorageDriver::Local(driver) => driver.store(file_key, file_data).await,
            StorageDriver::S3(driver) => driver.store(file_key, file_data).await,
        }
    }

    pub async fn load(&self, file_path: &str) -> Result<Vec<u8>, StorageError> {
        match self {
            StorageDriver::Local(driver) => driver.load(file_path).await,
            StorageDriver::S3(driver) => driver.load(file_path).await,
        }
    }

    pub async fn delete(&self, file_path: &str) -> Result<(), StorageError> {
        match self {
            StorageDriver::Local(driver) => driver.delete(file_path).await,
            StorageDriver::S3(driver) => driver.delete(file_path).await,
        }
    }

    pub fn get_url(&self, file_path: &str) -> String {
        match self {
            StorageDriver::Local(driver) => driver.get_url(file_path),
            StorageDriver::S3(driver) => driver.get_url(file_path),
        }
    }

    pub fn generate_signed_upload_url(
        &self,
        file_key: &PathBuf,
        file_type: &str,
        config: &Config,
    ) -> Result<String, StorageError> {
        match self {
            StorageDriver::Local(driver) => {
                driver.generate_signed_upload_url(file_key, file_type, config)
            }
            StorageDriver::S3(driver) => {
                driver.generate_signed_upload_url(file_key, file_type, config)
            }
        }
    }
}

#[derive(Clone)]
pub struct LocalStorageDriver {
    base_path: PathBuf,
    base_url: String,
}

impl LocalStorageDriver {
    pub fn new(base_path: PathBuf, base_url: String) -> Self {
        // Ensure the base directory exists
        if let Err(e) = fs::create_dir_all(&base_path) {
            eprintln!("Failed to create storage directory: {e}");
        }

        Self {
            base_path,
            base_url,
        }
    }

    pub async fn store(
        &self,
        file_key: &PathBuf,
        file_data: &Vec<u8>,
    ) -> Result<String, StorageError> {
        // Create note-specific directory
        let file_path = self.base_path.join(file_key);
        let file_dir = file_path.parent().unwrap();

        fs::create_dir_all(&file_dir)?;
        fs::write(&file_path, file_data)?;

        Ok(file_path.to_string_lossy().to_string())
    }

    pub async fn load(&self, file_path: &str) -> Result<Vec<u8>, StorageError> {
        let full_path = self.base_path.join(file_path);
        let data = fs::read(full_path)?;
        Ok(data)
    }

    pub async fn delete(&self, file_path: &str) -> Result<(), StorageError> {
        let full_path = self.base_path.join(file_path);
        fs::remove_file(full_path)?;
        Ok(())
    }

    pub fn get_url(&self, file_path: &str) -> String {
        let base_url_path =
            std::path::Path::new(self.base_path.to_str().unwrap().trim_start_matches("./"));

        let file_path = base_url_path.join("download").join(file_path);

        format!(
            "{}/{}",
            self.base_url.trim_end_matches('/'),
            file_path.to_string_lossy()
        )
    }

    pub fn generate_signed_upload_url(
        &self,
        file_key: &PathBuf,
        file_type: &str,
        config: &Config,
    ) -> Result<String, StorageError> {
        let secret = config
            .get_string("jwt.secret")
            .unwrap_or_else(|_| "secret".to_string());

        let exp = (Utc::now() + Duration::minutes(15)).timestamp();

        let token_claims = UploadToken {
            file_key: file_key.to_string_lossy().to_string(),
            file_type: file_type.to_string(),
            exp,
        };

        let token = encode(
            &Header::default(),
            &token_claims,
            &EncodingKey::from_secret(secret.as_ref()),
        )
        .map_err(|e| StorageError::ConfigError(format!("Failed to generate JWT: {e}")))?;

        let upload_url = format!(
            "{}/uploads/store/{}",
            self.base_url.trim_end_matches('/'),
            token
        );

        Ok(upload_url)
    }
}

#[derive(Clone)]
pub struct S3StorageDriver {
    bucket: String,
    region: String,
    access_key: String,
    secret_key: String,
    base_url: String,
}

impl S3StorageDriver {
    pub fn new(
        bucket: String,
        region: String,
        access_key: String,
        secret_key: String,
        base_url: String,
    ) -> Self {
        Self {
            bucket,
            region,
            access_key,
            secret_key,
            base_url,
        }
    }

    pub async fn store(
        &self,
        file_key: &PathBuf,
        file_data: &Vec<u8>,
    ) -> Result<String, StorageError> {
        // TODO: Implement actual S3 upload using aws-sdk-s3
        // For now, return error indicating S3 is not implemented
        Err(StorageError::S3Error(
            "S3 storage not implemented yet".to_string(),
        ))
    }

    pub async fn load(&self, _file_path: &str) -> Result<Vec<u8>, StorageError> {
        // TODO: Implement actual S3 load using aws-sdk-s3
        Err(StorageError::S3Error(
            "S3 storage not implemented yet".to_string(),
        ))
    }

    pub async fn delete(&self, _file_path: &str) -> Result<(), StorageError> {
        // TODO: Implement actual S3 delete using aws-sdk-s3
        Err(StorageError::S3Error(
            "S3 storage not implemented yet".to_string(),
        ))
    }

    pub fn get_url(&self, file_path: &str) -> String {
        format!("{}/{}", self.base_url.trim_end_matches('/'), file_path)
    }

    pub fn generate_signed_upload_url(
        &self,
        file_key: &PathBuf,
        _file_type: &str,
        _config: &Config,
    ) -> Result<String, StorageError> {
        // TODO: Implement S3 presigned URL generation using aws-sdk-s3
        // For now, return error indicating S3 presigned URLs are not implemented
        Err(StorageError::S3Error(
            "S3 presigned URLs not implemented yet".to_string(),
        ))
    }
}

pub fn create_storage_driver(settings: &Config) -> Result<StorageDriver, StorageError> {
    let driver_type = settings
        .get_string("storage.driver")
        .unwrap_or_else(|_| "local".to_string());

    match driver_type.as_str() {
        "local" => {
            let base_path = settings
                .get_string("storage.local.path")
                .unwrap_or_else(|_| "./uploads".to_string());
            let base_url = settings
                .get_string("storage.local.url")
                .unwrap_or_else(|_| "http://192.168.1.205:3000".to_string());

            Ok(StorageDriver::Local(LocalStorageDriver::new(
                PathBuf::from(base_path),
                base_url,
            )))
        }
        "s3" => {
            let bucket = settings
                .get_string("storage.s3.bucket")
                .map_err(|_| StorageError::ConfigError("S3 bucket not configured".to_string()))?;
            let region = settings
                .get_string("storage.s3.region")
                .map_err(|_| StorageError::ConfigError("S3 region not configured".to_string()))?;
            let access_key = settings.get_string("storage.s3.access_key").map_err(|_| {
                StorageError::ConfigError("S3 access key not configured".to_string())
            })?;
            let secret_key = settings.get_string("storage.s3.secret_key").map_err(|_| {
                StorageError::ConfigError("S3 secret key not configured".to_string())
            })?;
            let base_url = settings
                .get_string("storage.s3.url")
                .unwrap_or_else(|_| format!("https://{bucket}.s3.{region}.amazonaws.com"));

            Ok(StorageDriver::S3(S3StorageDriver::new(
                bucket, region, access_key, secret_key, base_url,
            )))
        }
        _ => Err(StorageError::ConfigError(format!(
            "Unknown storage driver: {driver_type}"
        ))),
    }
}
