---
applyTo: "**"
---
# Kontinue project
This project is a full-stack application built with Rust and React, designed to manage notes, projects, and workflows.

## Available packages
- app
The frontend application, written in React Native and TypeScript. The main libraries used are React Navigation for routing and TanStack Query for state management.

- ui
The UI components library, written in React Native and TypeScript. It provides reusable components for the frontend application.

- api
The rust backend API, built with Tokio Axum. It provides a RESTful API for the frontend application to interact with.

## Information
Kontinue can be used as a single-tenant or a multi-tenant application. In single-tenant mode, all data is stored in a single workspace, while in multi-tenant mode, each user has their own workspace. The API is designed to handle both modes seamlessly. Each schema is designed to track the workspace it belongs to using a `wid` (workspace identifier) field.

Users are not bound to a single workspace and can switch between workspaces. The API provides endpoints to manage workspaces, allowing users to create, update, and delete workspaces as needed.

## Database
Data is stored in a PostgreSQL database, and the API uses tokio-postgres queries for database interactions.

## Authentication
User authentication is handled using JSON Web Tokens (JWT). The `auth` middleware verifies the token and extracts user information for each request. The JWT gets stored in a cookie named `kontinue_token`.

All sessions are stored with an `access_token` and a `refresh_token`. The `access_token` is used for authentication, while the `refresh_token` is used to obtain a new `access_token` when it expires.

---
applyTo: "packages/api"
---
## API directory structure
All source code should be organized into the following directory structure:

```
src
├── main.rs
│── routes
│   ├── mod.rs
│   ├── project_route.rs
│   ├── note_route.rs
│   ├── user_route.rs
│   └── workspace_route.rs
├── middlewares
│   ├── mod.rs
│   └── auth.rs
│── schemas
│   ├── mod.rs
│   ├── label_schema.rs
│   ├── note_schema.rs
│   ├── user_schema.rs
│   ├── project_schema.rs
│   ├── project_lane_schema.rs
│   ├── user_schema.rs
│   ├── workspace_schema.rs
│   └── relations
│       ├── mod.rs
│       ├── note_label_relation.rs
│       ├── note_note_relation.rs
│       ├── note_user_assignment_relation.rs
│       ├── project_note_relation.rs
│       ├── user_session_relation.rs
│       └── user_role_relation.rs
└── utils
    ├── mod.rs
    ├── errors.rs
    ├── permissions.rs
    └── tokens.rs
```

### Relationships
The overall relationships between the schemas are as follows:

```
users
  workspaces
    projects
      project_lanes
      notes
        note_labels
        note_user_assignments
        note_note_relations
    labels
  user_sessions
  user_roles
```

In the project_note relation notes have two individual orders, one for the project and one for their project lane. This allows notes to be ordered within a project and within a project lane independently. The order should always be unique and strictly sequential starting from 0.

### Routes
All route handlers are defined in the `routes` directory. Each file contains handlers for a specific resource, such as `user_route.rs` for user-related endpoints. Each route handler has a `get_routes` function that returns a `Router` with the defined routes.

The routes are always registered with their respective path prefix, such as `/users` for user routes, `/projects` for project routes, etc. Individual operations on a resource are handled by path, such as `/users/:id` for user details or `/projects/:id/notes` for notes related to a project.

Any route that requires authentication has to be extended by the `auth` middleware, which checks for a valid JWT token in the request cookies.

**workspace_route.rs**:
- Workspace management, such as creating, updating, and deleting workspaces.
- Label management such as creating, updating, and deleting labels for notes
- Role management for users within a workspace.

**project_route.rs**:
- Project management, such as creating, updating, and deleting projects.
- Project lane management, such as creating, updating, and deleting project lanes.

**note_route.rs**:
- Note management, such as creating, updating, and deleting notes.
- Note assignment management, such as assigning notes to users.
- Note label management, such as adding and removing labels from notes.
- Note relation management, such as creating and deleting note relations (e.g., subnotes).
- Moving notes between projects and project lanes, such as moving a note from one project to another or from one lane to another within the same project.

**user_route.rs**:
- User management, such as updating and deleting the current users.
- User session management, such as creating and deleting user sessions.

### Middlewares
All middleware functions are defined in the `middlewares` directory. Each file contains a specific middleware.

The `auth` middleware is defined in `middlewares/auth.rs` and requires user authentication, the `maybe_auth` middleware is defined in the same file and processes the token if present but allows requests to proceed without authentication.

### Schemas
All data schemas are defined in the `schemas` directory. Each file contains a specific schema. The `relations` subdirectory contains files that define relationships between different schemas (such as `project_note_relation.rs`) or provides additional one-to-many information about schemas (such as `user_session_relation.rs`).

### Utils
All utility functions are defined in the `utils` directory. This includes error handling and token management utilities.

## Roles
To ensure proper access control, the API uses a role-based access control system. Each user has a role that determines their permissions. The roles are tracked in the `user_role_relation.rs` schema.

The value for `role` is a string, one of the following:
* owner: Full access to all resources, can manage every entity within their workspace and change other users role permissions for this workspace.
* admin: Can manage all resources, except updating or deleting the workspace itself. Cannot change the owner role.
* projectManager: Can create, update, and delete resources such as projects, notes, labels, etc within the workspace, but cannot manage users or change roles.
* member: Can create, update and delete notes they are assigned to, but cannot manage projects, labels, or other users. Members can only view projects and notes.

## Coding guidelines
Completely avoid unnecessary comments. Use clear and descriptive variable names. Follow Rust's naming conventions (snake_case for variables and functions, CamelCase for types).

### Route handlers
Every route handler should follow these guidelines:
- Use `State(state): State<SharedState>` to access shared state.
- Use `Extension(user): Extension<SessionUser>` to access the authenticated user. (if `auth` or `maybe_auth` middleware is applied)

Every route should have well defined request and response types, in the following we will refer to them as `_RequestBodyType_` and `_RequestResponseType_`, but they should be replaced with names that fit the context of the route
- Use `Json(payload): Json<_RequestBodyType_>` to extract the request body as JSON.
- Use `Result<Json<_RequestResponseType_>, AppError>` as the return type for route handlers that return

To automatically generate API documentation, use the `utoipa` crate:
- Add `#[utoipa::path(...)]` attributes to each route function, specifying:
  - `method` (HTTP method, e.g., get, post, put, delete)
  - `path` (endpoint path, e.g., "/{id}", do not include the base path)
  - `tags` (e.g., tag = "Workspace")
  - `description` (short summary of the endpoint)
  - `params` (for all path or query parameters, e.g., ("id" = Uuid, Path, description = "Workspace short unique identifier"))
  - `request_body` (for POST/PUT/PATCH endpoints, e.g., request_body = WorkspaceCreateRequest)
  - `responses` (status, body type, and description, e.g., (status = 200, body = WorkspaceResponse, description = "Workspace details"))

Example:
```rust
#[utoipa::path(
    get,
    path = "/{id}",
    tags("Workspace"),
    description = "Get a workspace by its short unique identifier.",
    params(
        ("id" = Uuid, Path, description = "Workspace short unique identifier")
    ),
    responses(
        (status = 200, body = WorkspaceResponse, description = "Workspace details"),
        (status = 404, description = "Workspace not found")
    )
)]
```

**IMPORTANT**:
- When querying the database ensure that the relevant schema and table is used
- Prefer using transactions for operations that involve multiple database queries to ensure atomicity and consistency.

