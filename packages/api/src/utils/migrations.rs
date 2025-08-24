use deadpool_postgres::Pool;
use std::fs;
use std::path::Path;
use tokio_postgres::Transaction;
use tracing::{error, info, warn};

#[derive(Debug, Clone)]
pub struct Migration {
    pub version: i32,
    pub name: String,
    pub up_sql: String,
    pub down_sql: Option<String>,
}

pub struct MigrationRunner {
    pool: Pool,
    migrations_dir: String,
}

impl MigrationRunner {
    pub fn new(pool: Pool, migrations_dir: Option<String>) -> Self {
        let migrations_dir = migrations_dir.unwrap_or_else(|| "migrations".to_string());
        Self {
            pool,
            migrations_dir,
        }
    }

    pub async fn ensure_migration_table(&self) -> Result<(), Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        client
            .execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations (
                    version INTEGER PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    checksum VARCHAR(64)
                )",
                &[],
            )
            .await?;

        Ok(())
    }

    pub async fn get_applied_migrations(&self) -> Result<Vec<i32>, Box<dyn std::error::Error>> {
        self.ensure_migration_table().await?;
        let client = self.pool.get().await?;

        let rows = client
            .query(
                "SELECT version FROM schema_migrations ORDER BY version",
                &[],
            )
            .await?;

        let versions: Vec<i32> = rows.iter().map(|row| row.get(0)).collect();
        Ok(versions)
    }

    pub async fn get_latest_migration_version(&self) -> Result<i32, Box<dyn std::error::Error>> {
        self.ensure_migration_table().await?;
        let client = self.pool.get().await?;

        let rows = client
            .query(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
                &[],
            )
            .await?;

        let version: i32 = rows[0].get(0);
        Ok(version)
    }

    pub fn load_migrations(&self) -> Result<Vec<Migration>, Box<dyn std::error::Error>> {
        let migrations_path = Path::new(&self.migrations_dir);

        if !migrations_path.exists() {
            warn!(
                "Migrations directory '{}' does not exist",
                self.migrations_dir
            );
            return Ok(vec![]);
        }

        let mut migrations = Vec::new();
        let entries = fs::read_dir(migrations_path)?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            if let Some(extension) = path.extension() {
                if extension == "sql" {
                    if let Some(file_stem) = path.file_stem() {
                        if let Some(file_name) = file_stem.to_str() {
                            if let Some(migration) = self.parse_migration_file(&path, file_name)? {
                                migrations.push(migration);
                            }
                        }
                    }
                }
            }
        }

        migrations.sort_by_key(|m| m.version);
        Ok(migrations)
    }

    fn parse_migration_file(
        &self,
        path: &Path,
        file_name: &str,
    ) -> Result<Option<Migration>, Box<dyn std::error::Error>> {
        let parts: Vec<&str> = file_name.splitn(2, '_').collect();
        if parts.len() != 2 {
            warn!(
                "Skipping migration file with invalid name format: {}",
                file_name
            );
            return Ok(None);
        }

        let version: i32 = parts[0]
            .parse()
            .map_err(|_| format!("Invalid migration version in filename: {}", file_name))?;

        let name = parts[1].to_string();
        let content = fs::read_to_string(path)?;

        let (up_sql, down_sql) = self.parse_migration_content(&content)?;

        Ok(Some(Migration {
            version,
            name,
            up_sql,
            down_sql,
        }))
    }

    fn parse_migration_content(
        &self,
        content: &str,
    ) -> Result<(String, Option<String>), Box<dyn std::error::Error>> {
        if content.contains("-- +migrate Up") && content.contains("-- +migrate Down") {
            let parts: Vec<&str> = content.split("-- +migrate Down").collect();
            if parts.len() != 2 {
                return Err(
                    "Invalid migration format: expected exactly one '-- +migrate Down' marker"
                        .into(),
                );
            }

            let up_part = parts[0].replace("-- +migrate Up", "").trim().to_string();
            let down_part = parts[1].trim().to_string();

            Ok((up_part, Some(down_part)))
        } else if content.contains("-- +migrate Up") {
            let up_sql = content.replace("-- +migrate Up", "").trim().to_string();
            Ok((up_sql, None))
        } else {
            Ok((content.trim().to_string(), None))
        }
    }

    pub async fn migrate_up(
        &self,
        target_version: Option<i32>,
    ) -> Result<(), Box<dyn std::error::Error>> {
        self.ensure_migration_table().await?;

        let migrations = self.load_migrations()?;
        let applied_versions = self.get_applied_migrations().await?;
        let current_version = self.get_latest_migration_version().await?;

        let target = target_version
            .unwrap_or_else(|| migrations.iter().map(|m| m.version).max().unwrap_or(0));

        if current_version >= target {
            info!(
                "Database is already at version {} (target: {})",
                current_version, target
            );
            return Ok(());
        }

        let pending_migrations: Vec<&Migration> = migrations
            .iter()
            .filter(|m| !applied_versions.contains(&m.version) && m.version <= target)
            .collect();

        if pending_migrations.is_empty() {
            info!("No pending migrations to apply");
            return Ok(());
        }

        info!("Applying {} migration(s)", pending_migrations.len());

        for migration in pending_migrations {
            self.apply_migration_up(migration).await?;
        }

        info!(
            "Migration completed successfully. Database is now at version {}",
            target
        );
        Ok(())
    }

    pub async fn migrate_down(
        &self,
        target_version: i32,
    ) -> Result<(), Box<dyn std::error::Error>> {
        self.ensure_migration_table().await?;

        let migrations = self.load_migrations()?;
        let applied_versions = self.get_applied_migrations().await?;
        let current_version = self.get_latest_migration_version().await?;

        if current_version <= target_version {
            info!(
                "Database is already at or below version {} (current: {})",
                target_version, current_version
            );
            return Ok(());
        }

        let migrations_to_revert: Vec<&Migration> = migrations
            .iter()
            .filter(|m| applied_versions.contains(&m.version) && m.version > target_version)
            .collect();

        if migrations_to_revert.is_empty() {
            info!("No migrations to revert");
            return Ok(());
        }

        info!("Reverting {} migration(s)", migrations_to_revert.len());

        // Revert migrations in reverse order
        let mut sorted_migrations = migrations_to_revert;
        sorted_migrations.sort_by_key(|m| std::cmp::Reverse(m.version));

        for migration in sorted_migrations {
            self.apply_migration_down(migration).await?;
        }

        info!(
            "Migration rollback completed successfully. Database is now at version {}",
            target_version
        );
        Ok(())
    }

    async fn apply_migration_up(
        &self,
        migration: &Migration,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut client = self.pool.get().await?;
        let tx = client.transaction().await?;

        info!(
            "Applying migration {}: {}",
            migration.version, migration.name
        );

        if let Err(e) = self.execute_migration_sql(&tx, &migration.up_sql).await {
            error!("Failed to apply migration {}: {}", migration.version, e);
            return Err(e);
        }

        tx.execute(
            "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)",
            &[&migration.version, &migration.name],
        )
        .await?;

        tx.commit().await?;
        info!("Successfully applied migration {}", migration.version);
        Ok(())
    }

    async fn apply_migration_down(
        &self,
        migration: &Migration,
    ) -> Result<(), Box<dyn std::error::Error>> {
        if migration.down_sql.is_none() {
            return Err(format!(
                "Migration {} does not have a down migration",
                migration.version
            )
            .into());
        }

        let mut client = self.pool.get().await?;
        let tx = client.transaction().await?;

        info!(
            "Reverting migration {}: {}",
            migration.version, migration.name
        );

        if let Err(e) = self
            .execute_migration_sql(&tx, migration.down_sql.as_ref().unwrap())
            .await
        {
            error!("Failed to revert migration {}: {}", migration.version, e);
            return Err(e);
        }

        tx.execute(
            "DELETE FROM schema_migrations WHERE version = $1",
            &[&migration.version],
        )
        .await?;

        tx.commit().await?;
        info!("Successfully reverted migration {}", migration.version);
        Ok(())
    }

    async fn execute_migration_sql(
        &self,
        tx: &Transaction<'_>,
        sql: &str,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let statements = sql
            .split(';')
            .map(|s| s.trim())
            .filter(|s| !s.is_empty() && !s.starts_with("--"));

        for statement in statements {
            if !statement.trim().is_empty() {
                tx.execute(statement, &[]).await.map_err(|e| {
                    error!("SQL execution failed: {}", e);
                    error!("Statement: {}", statement);
                    e
                })?;
            }
        }

        Ok(())
    }

    pub async fn migration_status(&self) -> Result<(), Box<dyn std::error::Error>> {
        self.ensure_migration_table().await?;

        let migrations = self.load_migrations()?;
        let applied_versions = self.get_applied_migrations().await?;
        let current_version = self.get_latest_migration_version().await?;

        info!("Migration Status:");
        info!("Current version: {}", current_version);
        info!("");

        if migrations.is_empty() {
            info!("No migration files found in '{}'", self.migrations_dir);
            return Ok(());
        }

        info!("Available migrations:");
        for migration in &migrations {
            let status = if applied_versions.contains(&migration.version) {
                "✓ Applied"
            } else {
                "✗ Pending"
            };
            info!("  {} - {} ({})", migration.version, migration.name, status);
        }

        let pending_count = migrations
            .iter()
            .filter(|m| !applied_versions.contains(&m.version))
            .count();

        if pending_count > 0 {
            info!("");
            info!("{} migration(s) pending", pending_count);
        }

        Ok(())
    }

    pub async fn create_migration(&self, name: &str) -> Result<String, Box<dyn std::error::Error>> {
        let migrations_path = Path::new(&self.migrations_dir);

        if !migrations_path.exists() {
            fs::create_dir_all(migrations_path)?;
            info!("Created migrations directory: {}", self.migrations_dir);
        }

        let current_version = self.get_latest_migration_version().await?;
        let new_version = current_version + 1;

        let sanitized_name = name
            .chars()
            .map(|c| if c.is_alphanumeric() { c } else { '_' })
            .collect::<String>()
            .to_lowercase();

        let filename = format!("{}_{}.sql", new_version, sanitized_name);
        let file_path = migrations_path.join(&filename);

        let template = format!(
            "-- +migrate Up\n-- Add your up migration here\n\n-- +migrate Down\n-- Add your down migration here\n"
        );

        fs::write(&file_path, template)?;

        let full_path = file_path.canonicalize()?.to_string_lossy().to_string();
        info!("Created migration file: {}", full_path);

        Ok(full_path)
    }
}
