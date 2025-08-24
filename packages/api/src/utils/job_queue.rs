use deadpool_postgres::Pool;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Semaphore;
use tokio::task::JoinHandle;
use tokio::time::sleep;
use tracing::{error, info};
use uuid::Uuid;

use crate::{
    schemas::job_schema::{JobStatus, JobType, MediaJobData},
    utils::storage::StorageDriver,
};

pub struct JobQueue {
    db_pool: Arc<Pool>,
    storage: Arc<StorageDriver>,
    workers: Vec<JoinHandle<()>>,
    shutdown_signal: tokio::sync::broadcast::Sender<()>,
}

impl Clone for JobQueue {
    fn clone(&self) -> Self {
        // Create a new job queue with the same configuration
        // This is mainly for shutdown purposes where we need to access the shutdown method
        Self {
            db_pool: self.db_pool.clone(),
            storage: self.storage.clone(),
            workers: Vec::new(), // Empty workers vec for the clone
            shutdown_signal: self.shutdown_signal.clone(),
        }
    }
}

pub struct JobWorker {
    id: usize,
    db_pool: Arc<Pool>,
    storage: Arc<StorageDriver>,
    semaphore: Arc<Semaphore>,
    shutdown_receiver: tokio::sync::broadcast::Receiver<()>,
}

impl JobQueue {
    pub fn new(max_workers: usize, db_pool: Arc<Pool>, storage: Arc<StorageDriver>) -> Self {
        let (shutdown_signal, _) = tokio::sync::broadcast::channel(1);
        let semaphore = Arc::new(Semaphore::new(max_workers));

        let mut workers = Vec::new();

        for i in 0..max_workers {
            let worker = JobWorker {
                id: i,
                db_pool: db_pool.clone(),
                storage: storage.clone(),
                semaphore: semaphore.clone(),
                shutdown_receiver: shutdown_signal.subscribe(),
            };

            let handle = tokio::spawn(worker.run());
            workers.push(handle);
        }

        info!("Started job queue with {} workers", max_workers);

        Self {
            db_pool,
            storage,
            workers,
            shutdown_signal,
        }
    }

    pub async fn create_job(
        &self,
        wid: Uuid,
        job_type: JobType,
        entity_id: Uuid,
        job_data: serde_json::Value,
    ) -> Result<Uuid, String> {
        let db = self.db_pool.get().await.map_err(|e| {
            error!("Failed to get database connection: {}", e);
            format!("Database connection failed: {e}")
        })?;

        let job_id = Uuid::new_v4();

        db.execute(
            "INSERT INTO jobs (id, wid, job_type, status, entity_id, job_data) VALUES ($1, $2, $3, $4, $5, $6)",
            &[
                &job_id,
                &wid,
                &job_type,
                &JobStatus::Pending,
                &entity_id,
                &job_data,
            ],
        )
        .await
        .map_err(|e| {
            error!("Failed to create job: {}", e);
            format!("Failed to create job: {e}")
        })?;

        info!(
            "Created job {} of type {:?} for entity {}",
            job_id, job_type, entity_id
        );
        Ok(job_id)
    }

    pub async fn shutdown(self) {
        let _ = self.shutdown_signal.send(());

        for worker in self.workers {
            if let Err(e) = worker.await {
                error!("Worker shutdown error: {}", e);
            }
        }

        info!("Job queue shut down");
    }
}

impl JobWorker {
    async fn run(mut self) {
        info!("Job worker {} started", self.id);

        loop {
            // Check for shutdown signal with timeout
            match tokio::time::timeout(Duration::from_millis(100), self.shutdown_receiver.recv())
                .await
            {
                Ok(shutdown_result) => match shutdown_result {
                    Ok(_) => {
                        info!("Job worker {} received shutdown signal", self.id);
                        break;
                    }
                    Err(_) => {
                        info!("Job worker {} shutdown channel closed", self.id);
                        break;
                    }
                },
                Err(_) => {
                    // Timeout occurred, no shutdown signal received, do work
                    self.work_loop().await;
                }
            }
        }

        info!("Job worker {} shut down", self.id);
    }

    async fn work_loop(&self) {
        let _permit = self.semaphore.acquire().await.unwrap();

        // Look for pending jobs
        match self.get_next_job().await {
            Ok(Some((job_id, wid, job_type, entity_id, job_data))) => {
                info!(
                    "Worker {} processing job {}: {:?}",
                    self.id, job_id, job_type
                );

                // Mark job as running
                if let Err(e) = self
                    .update_job_status(job_id, JobStatus::Running, None, None)
                    .await
                {
                    error!("Failed to mark job {} as running: {}", job_id, e);
                    return;
                }

                // Process the job
                let result = self.process_job(wid, &job_type, entity_id, &job_data).await;

                // Update job status based on result
                match result {
                    Ok(result_data) => {
                        if let Err(e) = self
                            .update_job_status(
                                job_id,
                                JobStatus::Completed,
                                Some(result_data),
                                None,
                            )
                            .await
                        {
                            error!("Failed to mark job {} as completed: {}", job_id, e);
                        }
                    }
                    Err(error_msg) => {
                        if let Err(e) = self
                            .update_job_status(
                                job_id,
                                JobStatus::Failed,
                                None,
                                Some(error_msg.clone()),
                            )
                            .await
                        {
                            error!("Failed to mark job {} as failed: {}", job_id, e);
                        }
                        error!("Job {} failed: {}", job_id, error_msg);
                    }
                }
            }
            Ok(None) => {
                // No pending jobs, sleep for a shorter duration to be more responsive
                sleep(Duration::from_millis(100)).await;
            }
            Err(e) => {
                error!("Worker {} failed to get next job: {}", self.id, e);
                sleep(Duration::from_millis(500)).await;
            }
        }
    }

    async fn get_next_job(
        &self,
    ) -> Result<Option<(Uuid, Uuid, JobType, Uuid, serde_json::Value)>, String> {
        let db = self
            .db_pool
            .get()
            .await
            .map_err(|e| format!("Database connection failed: {e}"))?;

        // Get the oldest pending job and lock it atomically
        let rows = db
            .query(
                "UPDATE jobs SET status = 'running', started_at = NOW()
             WHERE id = (
                 SELECT id FROM jobs
                 WHERE status = 'pending'
                 ORDER BY created_at ASC
                 LIMIT 1
                 FOR UPDATE SKIP LOCKED
             )
             RETURNING id, wid, job_type, entity_id, job_data",
                &[],
            )
            .await
            .map_err(|e| format!("Failed to get next job: {e}"))?;

        if rows.is_empty() {
            return Ok(None);
        }

        let row = &rows[0];
        Ok(Some((
            row.get("id"),
            row.get("wid"),
            row.get("job_type"),
            row.get("entity_id"),
            row.get("job_data"),
        )))
    }

    async fn update_job_status(
        &self,
        job_id: Uuid,
        status: JobStatus,
        result: Option<serde_json::Value>,
        error_message: Option<String>,
    ) -> Result<(), String> {
        let db = self
            .db_pool
            .get()
            .await
            .map_err(|e| format!("Database connection failed: {e}"))?;

        let finished_at = match status {
            JobStatus::Completed | JobStatus::Failed => Some("NOW()"),
            _ => None,
        };

        let query = if finished_at.is_some() {
            "UPDATE jobs SET status = $1, result = $2, error_message = $3, finished_at = NOW() WHERE id = $4"
        } else {
            "UPDATE jobs SET status = $1, result = $2, error_message = $3 WHERE id = $4"
        };

        db.execute(query, &[&status, &result, &error_message, &job_id])
            .await
            .map_err(|e| format!("Failed to update job status: {e}"))?;

        Ok(())
    }

    async fn process_job(
        &self,
        wid: Uuid,
        job_type: &JobType,
        entity_id: Uuid,
        job_data: &serde_json::Value,
    ) -> Result<serde_json::Value, String> {
        match job_type {
            JobType::GenerateThumbnail => {
                let data: MediaJobData = serde_json::from_value(job_data.clone())
                    .map_err(|e| format!("Invalid job data: {e}"))?;

                super::image_processor::generate_thumbnail(
                    wid,
                    self.db_pool.clone(),
                    self.storage.clone(),
                    entity_id,
                    &data.file_path,
                    data.mime_type.as_deref().unwrap_or(""),
                )
                .await?;

                Ok(serde_json::json!({"thumbnail_generated": true}))
            }
            _ => Err(format!("Unknown job type: {:?}", job_type)),
        }
    }
}
