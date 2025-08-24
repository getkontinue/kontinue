use config::Config;
use deadpool_postgres::Pool;
use std::sync::Arc;

use crate::utils::{job_queue::JobQueue, storage::StorageDriver};

#[derive(Clone)]
pub struct SharedState {
    pub db: Arc<Pool>,
    pub settings: Arc<Config>,
    pub storage: Arc<StorageDriver>,
    pub job_queue: Arc<JobQueue>,
}
