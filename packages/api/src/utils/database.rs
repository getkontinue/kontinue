use deadpool_postgres::{Object, Pool};
use tracing::{error, info, warn};

use crate::{schemas::*, utils::errors::AppError};

pub struct DatabaseManager {
    pool: Pool,
}

impl DatabaseManager {
    pub fn new(pool: Pool) -> Self {
        Self { pool }
    }

    pub async fn initialize_database(
        &self,
        drop_all: bool,
    ) -> Result<(), Box<dyn std::error::Error>> {
        if drop_all {
            info!("Dropping all database objects for clean initialization");
            self.drop_all_objects().await?;
        }

        self.create_enums().await?;
        self.create_tables().await?;
        // self.create_indices().await?;

        info!("Database initialization completed successfully");
        Ok(())
    }

    async fn drop_all_objects(&self) -> Result<(), Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        // Drop tables in reverse dependency order
        let drop_order = vec![
            "note_labels",
            "project_notes",
            "note_note_relations",
            "user_roles",
            "user_sessions",
            "note_user_assignments",
            "note_media",
            "notifications",
            "notes",
            "users",
            "project_lanes",
            "projects",
            "labels",
            "jobs",
            "workspaces",
        ];

        for table in drop_order {
            if let Err(e) = client
                .execute(&format!("DROP TABLE IF EXISTS {} CASCADE", table), &[])
                .await
            {
                warn!("Failed to drop table {}: {}", table, e);
            }
        }

        // Drop enums
        let enums = vec![
            "job_status",
            "job_type",
            "note_type",
            "note_priority",
            "media_status",
        ];

        for enum_name in enums {
            if let Err(e) = client
                .execute(&format!("DROP TYPE IF EXISTS {} CASCADE", enum_name), &[])
                .await
            {
                warn!("Failed to drop enum {}: {}", enum_name, e);
            }
        }

        Ok(())
    }

    async fn create_enums(&self) -> Result<(), Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        let enums = vec![
            (
                "job_status",
                vec!["pending", "running", "completed", "failed"],
            ),
            ("job_type", vec!["generate_thumbnail"]),
            ("note_type", vec!["note", "task"]),
            (
                "note_priority",
                vec![
                    "lowest", "lower", "low", "default", "high", "higher", "highest",
                ],
            ),
            (
                "media_status",
                vec!["pending", "uploading", "processing", "completed", "failed"],
            ),
        ];

        for (enum_name, values) in enums {
            let values_str = values
                .iter()
                .map(|v| format!("'{}'", v))
                .collect::<Vec<_>>()
                .join(", ");

            client
                .execute(
                    &format!(
                        "DO $$ BEGIN
    CREATE TYPE {} AS ENUM ({});
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;",
                        enum_name, values_str
                    ),
                    &[],
                )
                .await
                .map_err(|e| {
                    error!("Failed to create enum {}: {}", enum_name, e);
                    e
                })?;

            info!("Created enum: {}", enum_name);
        }

        Ok(())
    }

    async fn create_tables(&self) -> Result<(), Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        // Create tables in dependency order
        let table_definitions = vec![
            ("workspaces", Workspace::table_definition()),
            ("jobs", Job::table_definition()),
            ("users", User::table_definition()),
            ("projects", Project::table_definition()),
            ("project_lanes", ProjectLane::table_definition()),
            ("labels", Label::table_definition()),
            ("notes", Note::table_definition()),
            ("note_media", NoteMedia::table_definition()),
            ("notifications", Notification::table_definition()),
            // Relations
            ("user_sessions", UserSession::table_definition()),
            ("user_roles", UserRole::table_definition()),
            (
                "note_user_assignments",
                NoteUserAssignment::table_definition(),
            ),
            ("note_note_relations", NoteNoteRelation::table_definition()),
            ("note_labels", NoteLabel::table_definition()),
            ("project_notes", ProjectNote::table_definition()),
        ];

        for (table_name, definition) in table_definitions {
            client.execute(&definition, &[]).await.map_err(|e| {
                error!("Failed to create table {}: {}", table_name, e);
                e
            })?;

            info!("Created table: {}", table_name);
        }

        Ok(())
    }

    async fn create_indices(&self) -> Result<(), Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        let indices = vec![
            // Performance indices for common queries
            "CREATE INDEX IF NOT EXISTS idx_jobs_status_type ON jobs(status, job_type)",
            "CREATE INDEX IF NOT EXISTS idx_jobs_entity_id ON jobs(entity_id)",
            "CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at)",
            "CREATE INDEX IF NOT EXISTS idx_notes_project_id ON notes(project_id)",
            "CREATE INDEX IF NOT EXISTS idx_notes_lane_id ON notes(lane_id)",
            "CREATE INDEX IF NOT EXISTS idx_notes_project_order ON notes(project_order)",
            "CREATE INDEX IF NOT EXISTS idx_notes_lane_order ON notes(lane_order)",
            "CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id)",
            "CREATE INDEX IF NOT EXISTS idx_user_sessions_token_hash ON user_sessions(access_token_hash)",
            "CREATE INDEX IF NOT EXISTS idx_user_roles_workspace_user ON user_roles(wid, user_id)",
            "CREATE INDEX IF NOT EXISTS idx_note_user_assignments_note_id ON note_user_assignments(note_id)",
            "CREATE INDEX IF NOT EXISTS idx_note_user_assignments_user_id ON note_user_assignments(user_id)",
            "CREATE INDEX IF NOT EXISTS idx_project_notes_project_id ON project_notes(project_id)",
            "CREATE INDEX IF NOT EXISTS idx_project_notes_note_id ON project_notes(note_id)",
        ];

        for index_sql in indices {
            client.execute(index_sql, &[]).await.map_err(|e| {
                error!("Failed to create index: {}", e);
                e
            })?;
        }

        info!("Created all performance indices");
        Ok(())
    }

    pub async fn verify_schema(&self) -> Result<bool, Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        // Verify all required tables exist
        let required_tables = vec![
            "workspaces",
            "jobs",
            "users",
            "projects",
            "project_lanes",
            "labels",
            "notes",
            "note_media",
            "user_sessions",
            "user_roles",
            "note_user_assignments",
            "note_note_relations",
            "note_labels",
            "project_notes",
        ];

        for table in required_tables {
            let rows = client
                .query(
                    "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)",
                    &[&table],
                )
                .await?;

            let exists: bool = rows[0].get(0);
            if !exists {
                error!("Required table '{}' does not exist", table);
                return Ok(false);
            }
        }

        // Verify all required enums exist
        let required_enums = vec![
            "job_status",
            "job_type",
            "note_type",
            "note_priority",
            "media_status",
        ];

        for enum_name in required_enums {
            let rows = client
                .query(
                    "SELECT EXISTS (SELECT FROM pg_type WHERE typname = $1)",
                    &[&enum_name],
                )
                .await?;

            let exists: bool = rows[0].get(0);
            if !exists {
                error!("Required enum '{}' does not exist", enum_name);
                return Ok(false);
            }
        }

        info!("Database schema verification completed successfully");
        Ok(true)
    }

    pub async fn get_migration_version(&self) -> Result<i32, Box<dyn std::error::Error>> {
        let client = self.pool.get().await?;

        // Create migrations table if it doesn't exist
        client
            .execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )",
                &[],
            )
            .await?;

        // Get the latest migration version
        let rows = client
            .query(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
                &[],
            )
            .await?;

        let version: i32 = rows[0].get(0);
        Ok(version)
    }

    pub async fn apply_migration(
        &self,
        version: i32,
        sql: &str,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut client = self.pool.get().await?;

        // Execute migration in a transaction
        let tx = client.transaction().await?;

        tx.execute(sql, &[]).await?;
        tx.execute(
            "INSERT INTO schema_migrations (version) VALUES ($1)",
            &[&version],
        )
        .await?;

        tx.commit().await?;

        info!("Applied migration version {}", version);
        Ok(())
    }
}
