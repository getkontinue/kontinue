mod project_route;
mod note_route;
mod upload_route;
mod user_route;
mod workspace_route;

pub mod users {
    pub use super::user_route::*;
}

pub mod notes {
    pub use super::note_route::*;
}

pub mod workspaces {
    pub use super::workspace_route::*;
}

pub mod projects {
    pub use super::project_route::*;
}

pub mod uploads {
    pub use super::upload_route::*;
}
