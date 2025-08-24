pub mod job_schema;
pub mod label_schema;
pub mod note_media_schema;
pub mod note_schema;
pub mod notification_schema;
pub mod project_lane_schema;
pub mod project_schema;
pub mod relations;
pub mod user_avatar_schema;
pub mod user_schema;
pub mod workspace_schema;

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
