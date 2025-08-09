use std::net::{IpAddr, SocketAddr};
use std::str::FromStr;
use std::sync::Arc;

use axum::extract::MatchedPath;
use axum::http::HeaderValue;
use axum_client_ip::ClientIpSource;
use config::Config;
use deadpool_postgres::{Manager, ManagerConfig, Pool, RecyclingMethod};

use tokio_postgres::NoTls;
use tower_http::compression::CompressionLayer;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use tracing::info_span;
use utoipa::openapi::OpenApi;
use utoipa_axum::router::OpenApiRouter;

pub mod ext;
pub use ext::*;
mod middlewares;
mod routes;
mod schemas;
mod utils;

use crate::routes::{notes, notifications, projects, uploads, users, workspaces};
use crate::utils::database::DatabaseManager;
use crate::utils::job_queue::JobQueue;
use crate::utils::storage::{StorageDriver, create_storage_driver};

#[derive(Debug)]
struct IDError;

impl std::fmt::Display for IDError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Invalid ID format")
    }
}

#[derive(Clone)]
pub struct SharedState {
    db: Arc<Pool>,
    settings: Arc<Config>,
    storage: Arc<StorageDriver>,
    job_queue: Arc<JobQueue>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let settings = Config::builder()
        .add_source(config::File::with_name("kontinue").required(false))
        .add_source(config::Environment::with_prefix("KONTINUE"))
        .build()
        .unwrap();

    let log_level = settings
        .get_string("server.logLevel")
        .unwrap_or_else(|_| "debug".to_string());
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::from_str(&log_level).unwrap())
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| {
                format!(
                    "{}=debug,tower_http=debug,axum::rejection=trace",
                    env!("CARGO_CRATE_NAME")
                )
                .into()
            }),
        )
        .init();

    let postgres_host = settings
        .get_string("postgres.host")
        .unwrap_or_else(|_| "localhost".to_string());
    let postgres_user = settings
        .get_string("postgres.user")
        .unwrap_or_else(|_| "kontinue".to_string());
    let postgres_dbname = settings
        .get_string("postgres.dbname")
        .unwrap_or_else(|_| "kontinue".to_string());
    let mut pg_config = tokio_postgres::Config::new();
    pg_config.host(postgres_host);
    pg_config.user(postgres_user);
    pg_config.dbname(postgres_dbname);
    let mgr_config = ManagerConfig {
        recycling_method: RecyclingMethod::Fast,
    };

    let mgr = Manager::from_config(pg_config, NoTls, mgr_config);
    let pool = Pool::builder(mgr).max_size(16).build().unwrap();

    // Initialize database schema
    let db_manager = DatabaseManager::new(pool.clone());
    let drop_tables = settings.get_bool("debug.__CLEAR_DATABASE").unwrap_or(false);
    db_manager.initialize_database(drop_tables).await?;

    // Verify schema is correct
    if !db_manager.verify_schema().await? {
        return Err("Database schema verification failed".into());
    }

    let server_host = settings
        .get_string("server.host")
        .unwrap_or_else(|_| "0.0.0.0".to_string());
    let server_port = settings.get_int("server.port").unwrap_or(3000);
    let ip: IpAddr = server_host.parse().unwrap();
    let addr = SocketAddr::new(ip, server_port as u16);

    let openapi_path = settings
        .get_string("openapi.path")
        .unwrap_or_else(|_| "openapi.json".to_string());

    let storage_driver =
        create_storage_driver(&settings).expect("Failed to initialize storage driver");

    let max_workers = settings.get_int("job_queue.max_workers").unwrap_or(4) as usize;
    let job_queue = JobQueue::new(
        max_workers,
        Arc::new(pool.clone()),
        Arc::new(storage_driver.clone()),
    );

    let state = SharedState {
        db: Arc::new(pool),
        settings: Arc::new(settings),
        storage: Arc::new(storage_driver),
        job_queue: Arc::new(job_queue),
    };

    let cors_origin = state
        .settings
        .get_string("server.corsOrigin")
        .unwrap_or_else(|_| "http://localhost:8081".to_string());

    // Clone state for shutdown handler before moving it to router
    let shutdown_state = state.clone();

    let (router, mut api): (axum::Router, OpenApi) = OpenApiRouter::new()
        .nest("/users", users::get_routes(&state))
        .nest("/workspaces", workspaces::get_routes(&state))
        .nest("/projects", projects::get_routes(&state))
        .nest("/notes", notes::get_routes(&state))
        .nest("/notifications", notifications::get_routes(&state))
        .nest("/uploads", uploads::get_upload_routes(&state))
        .layer(ClientIpSource::ConnectInfo.into_extension())
        .layer(CompressionLayer::new())
        .layer(
            CorsLayer::new()
                .allow_credentials(true)
                .allow_headers(tower_http::cors::AllowHeaders::mirror_request())
                .allow_methods(tower_http::cors::AllowMethods::mirror_request())
                .allow_origin(cors_origin.parse::<HeaderValue>().unwrap()),
        )
        .layer(
            TraceLayer::new_for_http().make_span_with(|request: &axum::http::Request<_>| {
                let matched_path = request
                    .extensions()
                    .get::<MatchedPath>()
                    .map(MatchedPath::as_str);

                info_span!(
                    "http_request",
                    method = ?request.method(),
                    matched_path,
                    some_other_field = tracing::field::Empty,
                )
            }),
        )
        .with_state(state)
        .split_for_parts();

    api.info = utoipa::openapi::Info::builder()
        .title("Kontinue API")
        .version(env!("CARGO_PKG_VERSION"))
        .description(Some("API for Kontinue"))
        .license(Some(
            utoipa::openapi::License::builder()
                .name("AGPLv3")
                .identifier(Some("AGPL-3.0-only"))
                .url(Some("https://opensource.org/license/agpl-v3"))
                .build(),
        ))
        .contact(Some(
            utoipa::openapi::Contact::builder()
                .name(Some("Kontinue Team"))
                .email(Some("hello@kontinue.com"))
                .build(),
        ))
        .build();

    // Write api to file
    let api_json = api.to_pretty_json().unwrap();
    std::fs::write(openapi_path, api_json).expect("Unable to write file");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind address");
    tracing::debug!("listening on {}", listener.local_addr().unwrap());

    axum::serve(
        listener,
        router.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(async {
        let ctrl_c = async {
            tokio::signal::ctrl_c()
                .await
                .expect("failed to install Ctrl+C handler");
        };

        #[cfg(unix)]
        let terminate = async {
            use tokio::signal::unix::{SignalKind, signal};
            signal(SignalKind::terminate())
                .expect("failed to install signal handler")
                .recv()
                .await;
        };

        #[cfg(not(unix))]
        let terminate = std::future::pending::<()>();

        tokio::select! {
            _ = ctrl_c => {
                tracing::info!("Received Ctrl+C, shutting down gracefully...");
            },
            _ = terminate => {
                tracing::info!("Received SIGTERM, shutting down gracefully...");
            },
        }

        // Shutdown job queue
        tracing::info!("Shutting down job queue...");
        let job_queue =
            Arc::try_unwrap(shutdown_state.job_queue).unwrap_or_else(|arc| (*arc).clone());
        job_queue.shutdown().await;
        tracing::info!("Job queue shut down complete");
    })
    .await
    .expect("server failed");

    Ok(())
}
