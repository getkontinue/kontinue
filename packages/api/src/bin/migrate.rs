use config::Config;
use deadpool_postgres::{Manager, ManagerConfig, Pool, RecyclingMethod};
use kontinue_api::utils::migrations::MigrationRunner;
use std::env;
use tokio_postgres::NoTls;
use tracing::info;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Initialize logging
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::INFO)
        .init();

    // Load configuration
    let settings = Config::builder()
        .add_source(config::File::with_name("kontinue").required(false))
        .add_source(config::Environment::with_prefix("KONTINUE"))
        .build()
        .unwrap();

    // Setup database connection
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
    let pool = Pool::builder(mgr).max_size(4).build().unwrap();

    // Parse command line arguments
    let args: Vec<String> = env::args().collect();
    if args.len() < 2 {
        print_usage();
        std::process::exit(1);
    }

    let migration_runner = MigrationRunner::new(pool, None);

    match args[1].as_str() {
        "up" => {
            let target_version = if args.len() > 2 {
                Some(args[2].parse::<i32>()?)
            } else {
                None
            };
            migration_runner.migrate_up(target_version).await?;
        }
        "down" => {
            if args.len() < 3 {
                eprintln!("Error: 'down' command requires a target version");
                print_usage();
                std::process::exit(1);
            }
            let target_version = args[2].parse::<i32>()?;
            migration_runner.migrate_down(target_version).await?;
        }
        "status" => {
            migration_runner.migration_status().await?;
        }
        "create" => {
            if args.len() < 3 {
                eprintln!("Error: 'create' command requires a migration name");
                print_usage();
                std::process::exit(1);
            }
            let name = &args[2];
            let file_path = migration_runner.create_migration(name).await?;
            info!("Created migration: {}", file_path);
        }
        _ => {
            eprintln!("Error: Unknown command '{}'", args[1]);
            print_usage();
            std::process::exit(1);
        }
    }

    Ok(())
}

fn print_usage() {
    println!("Migration CLI Usage:");
    println!("  migrate up [version]      - Apply pending migrations (up to optional version)");
    println!("  migrate down <version>    - Rollback migrations to specified version");
    println!("  migrate status            - Show migration status");
    println!("  migrate create <name>     - Create a new migration file");
    println!();
    println!("Examples:");
    println!("  migrate up                - Apply all pending migrations");
    println!("  migrate up 5              - Apply migrations up to version 5");
    println!("  migrate down 3            - Rollback to version 3");
    println!("  migrate status            - Show current migration status");
    println!("  migrate create add_users  - Create new migration named 'add_users'");
}
