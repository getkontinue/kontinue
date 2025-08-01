mod job_schema;
mod label_schema;
mod project_lane_schema;
mod project_schema;
mod relations;
mod task_media_schema;
mod task_schema;
mod user_schema;
mod workspace_schema;

pub trait Schema {
    fn table_definition() -> String;
}

fn create_table(table_name: &str, vec: Vec<(&'static str, &'static str)>) -> String {
    let column_definitions: Vec<String> = vec
        .into_iter()
        .map(|(name, definition)| format!("  {name} {definition}"))
        .collect();

    format!(
        "CREATE TABLE IF NOT EXISTS {table_name} (\n{}\n)",
        column_definitions.join(",\n")
    )
}

pub use job_schema::{Job, JobRequest, JobStatus, JobTypeEnum, MediaJobData};
pub use label_schema::Label;
pub use project_lane_schema::ProjectLane;
pub use project_schema::Project;
pub use relations::{
    ProjectTask, TaskLabel, TaskTaskRelation, TaskUserAssignment, UserRole, UserSession,
};
pub use task_media_schema::{TaskMedia, TaskMediaRequest, TaskMediaResponse};
pub use task_schema::Task;
pub use user_schema::User;
pub use workspace_schema::Workspace;
