use deadpool_postgres::Pool;
use tracing::{error, info};

use crate::{
    schemas::{
        job_schema::Job,
        label_schema::Label,
        note_media_schema::NoteMedia,
        note_schema::Note,
        notification_schema::Notification,
        project_lane_schema::ProjectLane,
        project_schema::Project,
        relations::{
            NoteLabel, NoteNoteRelation, NoteUserAssignment, ProjectNote, UserRole, UserSession,
        },
        user_avatar_schema::UserAvatar,
        user_schema::User,
        workspace_schema::Workspace,
        *,
    },
    utils::migrations::MigrationRunner,
};

pub struct DatabaseManager {
    pool: Pool,
}

impl DatabaseManager {
    pub fn new(pool: Pool) -> Self {
        Self { pool }
    }

    pub async fn initialize_database(&self) -> Result<(), Box<dyn std::error::Error>> {
        let migration_runner = MigrationRunner::new(self.pool.clone(), None);

        // Check if this is a fresh database (no migrations table or no applied migrations)
        let current_version = migration_runner
            .get_latest_migration_version()
            .await
            .unwrap_or(0);

        if current_version == 0 {
            info!("Fresh database detected, creating initial schema");
            self.create_initial_schema().await?;
            info!("Initial schema created successfully");
        } else {
            info!(
                "Existing database detected (version {}), running migrations",
                current_version
            );
            migration_runner.migrate_up(None).await?;
        }

        // Verify schema is correct after initialization/migration
        if !self.verify_schema().await? {
            return Err("Database schema verification failed after initialization".into());
        }

        info!("Database initialization completed successfully");
        Ok(())
    }

    async fn create_initial_schema(&self) -> Result<(), Box<dyn std::error::Error>> {
        self.create_enums().await?;
        self.create_tables().await?;
        // self.create_indices().await?;

        // Mark initial schema as version 1
        let migration_runner = MigrationRunner::new(self.pool.clone(), None);
        migration_runner.ensure_migration_table().await?;

        let client = self.pool.get().await?;
        client.execute(
            "INSERT INTO schema_migrations (version, name) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            &[&1, &"initial_schema".to_string()],
        ).await?;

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
            ("user_avatars", UserAvatar::table_definition()),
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
            "user_avatars",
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

    pub fn get_migration_runner(&self) -> MigrationRunner {
        MigrationRunner::new(self.pool.clone(), None)
    }
}
