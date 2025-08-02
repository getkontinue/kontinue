# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Structure

This is a monorepo workspace with two main packages:
- `packages/api/` - Rust backend API using Axum framework
- `packages/app/` - React Native/Expo frontend application

The project uses Bun as the package manager and runtime for JavaScript/TypeScript code.

## Development Commands

### Root Level
- `bun install` - Install dependencies for all packages

### API (Rust Backend) - `packages/api/`
- `bun run start` or `bacon run-long` - Start the API server with auto-reload
- `cargo check` - Check compilation without building
- `cargo clippy` - Run linter (also available as `bacon clippy-all`)
- `cargo test` - Run tests (also available as `bacon test`)
- `cargo run` - Build and run the API server
- Database setup: `./setup_dev_db.sh` - Creates PostgreSQL database and user

### App (React Native/Expo) - `packages/app/`
- `bun run start` or `expo start` - Start Expo development server
- `bun run android` - Start on Android
- `bun run ios` - Start on iOS
- `bun run web` - Start web version
- `bun run lint` or `expo lint` - Run ESLint
- `bun run gen-types` - Generate TypeScript types from OpenAPI spec (`../api/openapi.json`)
- `bun run build-editor` - Build the rich text editor component

### Code Quality
- **Biome** is used for linting and formatting across the project (configured in `biome.json`)
- **TypeScript** is used with strict configuration
- **Bacon** is used for Rust development workflow with file watching

## Architecture Overview

### Backend (API)
- **Framework**: Axum web framework with async Rust
- **Database**: PostgreSQL with tokio-postgres and deadpool for connection pooling
- **Authentication**: JWT tokens with bcrypt for password hashing, stored in `kontinue_token` cookie
- **Sessions**: Uses both `access_token` and `refresh_token` for authentication flow
- **API Documentation**: Auto-generated OpenAPI spec using utoipa
- **Multi-tenancy**: Supports both single-tenant and multi-tenant modes using workspace identifiers (`wid`)
- **Key modules**:
  - `routes/` - HTTP route handlers (users, projects, notes, workspaces)
  - `schemas/` - Database models and relations
  - `middlewares/` - Authentication (`auth` and `maybe_auth`) and other middleware
  - `utils/` - Errors, permissions, tokens utilities

### Directory Structure (API)
```
src/
├── main.rs
├── routes/
│   ├── mod.rs
│   ├── project_route.rs    # Project and project lane management
│   ├── note_route.rs       # Note management, assignments, labels, relations
│   ├── user_route.rs       # User and session management
│   └── workspace_route.rs  # Workspace, label, and role management
├── middlewares/
│   ├── mod.rs
│   └── auth.rs            # JWT authentication middleware
├── schemas/
│   ├── mod.rs
│   ├── *_schema.rs        # Core entity schemas
│   └── relations/         # Many-to-many and relationship schemas
└── utils/
    ├── mod.rs
    ├── errors.rs
    ├── permissions.rs
    └── tokens.rs
```

### Role-Based Access Control
- **owner**: Full workspace access, can manage users and roles
- **admin**: Can manage all resources except workspace itself, cannot change owner role
- **projectManager**: Can manage projects, notes, labels but not users or roles
- **member**: Can only manage assigned notes, view-only access to projects

### Database Relationships
```
users
  workspaces (via user_roles)
    projects
      project_lanes
      notes (dual ordering: project-level and lane-level)
        note_labels
        note_user_assignments
        note_note_relations (subnotes)
    labels
  user_sessions
```

### Frontend (App)
- **Framework**: React Native with Expo
- **Navigation**: Expo Router with drawer and tab navigation
- **State Management**: TanStack Query for server state, AsyncStorage for persistence
- **UI**: Custom component library in `components/ui/` plus a separate UI package
- **Internationalization**: i18next with locale files in `localisation/locales/`
- **Rich Text**: TipTap editor with custom native integration
- **Key features**:
  - Offline-first architecture with data synchronization
  - Custom theming system with light/dark mode support
  - Note management with drag-and-drop ordering
  - Multi-workspace support

### Packages Overview
- **app**: Frontend React Native application with Expo, React Navigation, and TanStack Query
- **ui**: Reusable UI components library for React Native and TypeScript
- **api**: Rust backend API built with Tokio Axum providing RESTful endpoints

### Note Ordering System
Notes maintain dual ordering for flexibility:
- **Project-level ordering**: Notes ordered within the entire project
- **Lane-level ordering**: Notes ordered within specific project lanes
- Both orders are unique, sequential integers starting from 0
- Uses simple integer incrementation approach (see DOCS.md for design rationale)

### Development Notes
- The project uses path aliases (`@/*` maps to `src/*` in the app)
- OpenAPI types are auto-generated from the Rust backend to the TypeScript frontend
- Biome configuration enforces specific import ordering and code style
- The rich text editor has both native and web implementations
- Database patches are applied for react-native-sortables and @tiptap/extension-link

## API Development Guidelines

### Route Handler Standards
- Use `State(state): State<SharedState>` for shared application state
- Use `Extension(user): Extension<SessionUser>` for authenticated user access
- Use `Json(payload): Json<RequestType>` for JSON request bodies
- Return `Result<Json<ResponseType>, AppError>` from handlers
- Apply `auth` middleware for authenticated routes, `maybe_auth` for optional auth

### Database Best Practices
- Use transactions for multi-query operations to ensure atomicity
- Always verify correct schema/table usage in queries
- Follow workspace isolation using `wid` (workspace identifier) fields

### API Documentation
All routes must include `#[utoipa::path(...)]` attributes with:
- `method`, `path`, `tags`, `description`
- `params` for path/query parameters
- `request_body` for POST/PUT/PATCH endpoints
- `responses` with status codes and descriptions

### Coding Standards
- Avoid unnecessary comments, use descriptive variable names
- Follow Rust naming conventions (snake_case for variables/functions, CamelCase for types)
- Prefer clear, self-documenting code

## Key Configuration Files
- `biome.json` - Code formatting and linting rules
- `packages/api/bacon.toml` - Rust development workflow configuration
- `packages/app/tsconfig.json` - TypeScript configuration with path aliases
- `packages/api/Cargo.toml` - Rust dependencies and project metadata
- `.github/instructions/main.instructions.md` - Detailed project guidelines and architecture