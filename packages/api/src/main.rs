use std::net::{IpAddr, SocketAddr};
use std::str::FromStr;
use std::sync::Arc;

use axum::extract::MatchedPath;
use axum_client_ip::ClientIpSource;
use config::Config;
use deadpool_postgres::{Manager, ManagerConfig, Pool, RecyclingMethod};

use sqids::Sqids;
use tokio_postgres::NoTls;
use tower_http::compression::CompressionLayer;
use tower_http::trace::TraceLayer;
use tracing::info_span;
use utoipa::openapi::OpenApi;
use utoipa_axum::router::OpenApiRouter;

mod middlewares;
mod routes;
mod schemas;
mod utils;

use crate::routes::{projects, tasks, users, workspaces};
use crate::schemas::Schema;

#[derive(Debug)]
struct IDError;

struct IDManager {
    sqids: Sqids,
    constant: u32,
}

impl IDManager {
    fn encode(&self, id: i32) -> Result<String, sqids::Error> {
        self.sqids.encode(&[id as u64, self.constant.into()])
    }

    fn decode(&self, id: &str) -> Result<i32, IDError> {
        let decoded = self.sqids.decode(id);
        if let Some(first) = decoded.first() {
            Ok(*first as i32)
        } else {
            Err(IDError)
        }
    }
}

#[derive(Clone)]
pub struct SharedState {
    db: Arc<Pool>,
    settings: Arc<Config>,
    id_manager: Arc<IDManager>,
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

    let sqids_alphabet = settings
        .get_string("sqids.alphabet")
        .unwrap_or_else(|_| "abcdefghijklmopq0123456789".to_string());
    let sqids_constant = settings.get_int("sqids.constant").unwrap_or(999);
    let sqids_min_length = settings.get_int("sqids.minLength").unwrap_or(8);

    let sqids = Sqids::builder()
        .alphabet(sqids_alphabet.chars().collect())
        .min_length(sqids_min_length as u8)
        .build()
        .expect("Failed to create Sqids instance");

    let id_manager = IDManager {
        sqids,
        constant: sqids_constant as u32,
    };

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

    // While developing, drop all tables to ensure a clean state
    let drop_tables = settings.get_bool("debug.__CLEAR_DATABASE").unwrap_or(false);
    if drop_tables {
        let db = pool.get().await?;
        db.execute("DROP TABLE IF EXISTS task_labels", &[]).await?;
        db.execute("DROP TABLE IF EXISTS project_tasks", &[])
            .await?;
        db.execute("DROP TABLE IF EXISTS task_task_relations", &[])
            .await?;
        db.execute("DROP TABLE IF EXISTS user_roles", &[]).await?;
        db.execute("DROP TABLE IF EXISTS user_sessions", &[])
            .await?;
        db.execute("DROP TABLE IF EXISTS task_user_assignments", &[])
            .await?;
        db.execute("DROP TABLE IF EXISTS tasks", &[]).await?;
        db.execute("DROP TABLE IF EXISTS users", &[]).await?;
        db.execute("DROP TABLE IF EXISTS project_lanes", &[])
            .await?;
        db.execute("DROP TABLE IF EXISTS projects", &[]).await?;
        db.execute("DROP TABLE IF EXISTS plugins", &[]).await?;
        db.execute("DROP TABLE IF EXISTS labels", &[]).await?;
        db.execute("DROP TABLE IF EXISTS workspaces", &[]).await?;
    }

    // Create the database schema if it doesn't exist
    let db = pool.get().await?;
    db.execute(&schemas::Workspace::table_definition(), &[])
        .await?;
    db.execute(&schemas::User::table_definition(), &[]).await?;
    db.execute(&schemas::Task::table_definition(), &[]).await?;
    db.execute(&schemas::Project::table_definition(), &[])
        .await?;
    db.execute(&schemas::ProjectLane::table_definition(), &[])
        .await?;
    db.execute(&schemas::Plugin::table_definition(), &[])
        .await?;
    db.execute(&schemas::Label::table_definition(), &[]).await?;

    // Relations
    db.execute(&schemas::UserSession::table_definition(), &[])
        .await?;
    db.execute(&schemas::UserRole::table_definition(), &[])
        .await?;
    db.execute(&schemas::TaskUserAssignment::table_definition(), &[])
        .await?;
    db.execute(&schemas::TaskTaskRelation::table_definition(), &[])
        .await?;
    db.execute(&schemas::TaskLabel::table_definition(), &[])
        .await?;
    db.execute(&schemas::ProjectTask::table_definition(), &[])
        .await?;

    let server_host = settings
        .get_string("server.host")
        .unwrap_or_else(|_| "127.0.0.1".to_string());
    let server_port = settings.get_int("server.port").unwrap_or(3000);
    let ip: IpAddr = server_host.parse().unwrap();
    let addr = SocketAddr::new(ip, server_port as u16);

    let openapi_path = settings
        .get_string("openapi.path")
        .unwrap_or_else(|_| "openapi.json".to_string());

    let state = SharedState {
        db: Arc::new(pool),
        settings: Arc::new(settings),
        id_manager: Arc::new(id_manager),
    };

    let (router, mut api): (axum::Router, OpenApi) = OpenApiRouter::new()
        .nest("/users", users::get_routes(&state))
        .nest("/workspaces", workspaces::get_routes(&state))
        .nest("/projects", projects::get_routes(&state))
        .nest("/tasks", tasks::get_routes(&state))
        .layer(ClientIpSource::ConnectInfo.into_extension())
        .layer(CompressionLayer::new())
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
    .await
    .expect("server failed");

    Ok(())
}
