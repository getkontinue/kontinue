mod job_schema;
mod label_schema;
mod note_media_schema;
mod note_schema;
mod notification_schema;
mod project_lane_schema;
mod project_schema;
mod relations;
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

pub use job_schema::*;
pub use label_schema::*;
pub use note_media_schema::*;
pub use note_schema::*;
pub use notification_schema::*;
pub use project_lane_schema::*;
pub use project_schema::*;
pub use relations::*;
pub use user_schema::*;
pub use workspace_schema::*;
