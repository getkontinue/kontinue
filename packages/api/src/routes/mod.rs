mod plugin_route;
mod project_route;
mod task_route;
mod user_route;
mod workspace_route;

pub mod users {
    pub use super::user_route::*;
}

pub mod tasks {
    pub use super::task_route::*;
}

pub mod workspaces {
    pub use super::workspace_route::*;
}

pub mod projects {
    pub use super::project_route::*;
}

pub mod plugins {
    pub use super::plugin_route::*;
}
