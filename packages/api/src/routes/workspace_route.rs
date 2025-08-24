use axum::{Extension, Json, extract::State, middleware::from_fn_with_state};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::{
    SharedState,
    ext::row_ext::RowExt,
    middlewares::{
        self,
        auth::{OptWidSessionUser, SessionUser},
    },
    utils::errors::AppError,
};

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .merge(
            OpenApiRouter::new()
                .routes(routes!(create_workspace))
                .route_layer(from_fn_with_state(state.clone(), middlewares::auth_opt_wid)),
        )
        .merge(
            OpenApiRouter::new()
                .routes(routes!(get_workspaces))
                .routes(routes!(update_workspace))
                .routes(routes!(delete_workspace))
                .routes(routes!(get_workspace_users))
                .routes(routes!(get_labels))
                .routes(routes!(create_label))
                .routes(routes!(update_label))
                .routes(routes!(delete_label))
                .route_layer(from_fn_with_state(state.clone(), middlewares::auth)),
        )
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceResponse {
    pub id: Uuid,
    pub name: String,
    pub settings: Option<Value>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    get,
    path = "/",
    tag = "Workspace",
    description = "Get all workspaces for the authenticated user.",
    responses(
        (status = 200, body = [WorkspaceResponse], description = "List of workspaces for the user")
    )
)]
async fn get_workspaces(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
) -> Result<Json<Vec<WorkspaceResponse>>, AppError> {
    let roles = user.roles.keys().cloned().collect::<Vec<_>>();

    let db = state.db.get().await.unwrap();
    let rows = db
        .query(
            "SELECT id, name, settings, created_at, updated_at FROM workspaces WHERE id = ANY($1)",
            &[&roles],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to query workspaces: {e}");
            AppError::InternalServerError("Failed to query workspaces")
        })?;

    let mut workspaces = Vec::new();
    for row in rows {
        workspaces.push(WorkspaceResponse {
            id: row.get("id"),
            name: row.get("name"),
            settings: row.get("settings"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }
    Ok(Json(workspaces))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceCreateRequest {
    pub id: Option<Uuid>,
    pub name: String,
}

#[utoipa::path(
    post,
    path = "/",
    tag = "Workspace",
    description = "Create a new workspace for the authenticated user.",
    request_body = WorkspaceCreateRequest,
    responses(
        (status = 201, body = WorkspaceResponse, description = "The created workspace")
    )
)]
async fn create_workspace(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<WorkspaceCreateRequest>,
) -> Result<Json<WorkspaceResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();

    let id = payload.id.unwrap_or_else(Uuid::new_v4);

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let row = tx
        .query_one(
            "INSERT INTO workspaces (id, name) VALUES ($1, $2) RETURNING id, name, settings, created_at, updated_at",
            &[&id, &payload.name],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create workspace: {e}");
            AppError::InternalServerError("Failed to create workspace")
        })?;

    let wid = row.get("id");
    tx.query(
        "INSERT INTO user_roles (wid, user_id, role, assigned_at) VALUES ($1, $2, 'owner', NOW())",
        &[&wid, &user.id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to assign owner role: {e}");
        AppError::InternalServerError("Failed to assign owner role")
    })?;

    tx.query(
        "UPDATE users SET current_workspace = $1 WHERE id = $2",
        &[&wid, &user.id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update user's current workspace: {e}");
        AppError::InternalServerError("Failed to update user's current workspace")
    })?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    Ok(Json(WorkspaceResponse {
        id: wid,
        name: row.get("name"),
        settings: row.get("settings"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceUpdateRequest {
    pub name: Option<String>,
    pub settings: Option<Value>,
}

#[utoipa::path(
    put,
    path = "/{id}",
    tag = "Workspace",
    description = "Update a workspace by its short unique identifier. Only Owner or Admin can update.",
    params(
        ("id" = Uuid, Path, description = "Workspace short unique identifier")
    ),
    request_body = WorkspaceUpdateRequest,
    responses(
        (status = 200, body = WorkspaceResponse, description = "The updated workspace"),
        (status = 403, description = "Insufficient permissions to update workspace"),
        (status = 400, description = "Invalid workspace id or no fields to update")
    )
)]
async fn update_workspace(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<WorkspaceUpdateRequest>,
) -> Result<Json<WorkspaceResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&id);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update workspace",
            ));
        }
    }
    let mut sets = vec![];
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![];
    let mut idx = 1;
    if let Some(name) = &payload.name {
        sets.push(format!("name = ${idx}"));
        params.push(name);
        idx += 1;
    }
    if let Some(settings) = &payload.settings {
        sets.push(format!("settings = ${idx}"));
        params.push(settings);
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let query = format!(
        "UPDATE workspaces SET {} WHERE id = ${} RETURNING id, name, settings, created_at, updated_at",
        sets.join(", "),
        idx
    );
    params.push(&id);
    let row = db.query_one(&query, &params).await.map_err(|e| {
        tracing::error!("Failed to update workspace: {e}");
        AppError::InternalServerError("Failed to update workspace")
    })?;

    Ok(Json(WorkspaceResponse {
        id,
        name: row.get("name"),
        settings: row.get("settings"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{id}",
    tag = "Workspace",
    description = "Delete a workspace by its short unique identifier. Only Owner can delete.",
    params(
        ("id" = Uuid, Path, description = "Workspace short unique identifier")
    ),
    responses(
        (status = 204, description = "Workspace deleted successfully"),
        (status = 403, description = "Only workspace owner can delete workspace"),
        (status = 400, description = "Invalid workspace id")
    )
)]
async fn delete_workspace(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&id);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Only workspace owner can delete workspace",
            ));
        }
    }
    db.execute("DELETE FROM workspaces WHERE id = $1", &[&id])
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete workspace: {e}");
            AppError::InternalServerError("Failed to delete workspace")
        })?;
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceUserResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub avatar: Option<String>,
    pub roles: Vec<String>,
}

#[utoipa::path(
    get,
    path = "/users",
    tag = "Workspace",
    description = "Get all users in the current workspace.",
    responses((status = 200, body = [WorkspaceUserResponse], description = "List of workspace users"))
)]
async fn get_workspace_users(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
) -> Result<Json<Vec<WorkspaceUserResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    let rows = db
        .query(
            "SELECT u.id, u.name, u.email, u.avatar, ARRAY_AGG(ur.role) as roles
             FROM users u
             JOIN user_roles ur ON u.id = ur.user_id
             WHERE ur.wid = $1
             GROUP BY u.id, u.name, u.email, u.avatar
             ORDER BY u.name ASC",
            &[&user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get workspace users: {e}");
            AppError::InternalServerError("Failed to get workspace users")
        })?;

    let mut users = Vec::new();
    for row in rows {
        let roles: Vec<String> = row.get("roles");
        users.push(WorkspaceUserResponse {
            id: row.get("id"),
            name: row.get("name"),
            email: row.get("email"),
            avatar: row.get("avatar"),
            roles,
        });
    }

    Ok(Json(users))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelResponse {
    pub id: Uuid,
    pub name: String,
    pub color: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelCreateRequest {
    pub name: String,
    pub color: Option<String>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelUpdateRequest {
    pub name: Option<String>,
    pub color: Option<String>,
}

#[utoipa::path(
    get,
    path = "/{id}/labels",
    tag = "Label",
    description = "Get all labels for a workspace.",
    params(("id" = Uuid, Path, description = "Workspace unique identifier")),
    responses((status = 200, body = [LabelResponse], description = "List of labels for the workspace"))
)]
async fn get_labels(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<Json<Vec<LabelResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    if !user.roles.contains_key(&id) {
        return Err(AppError::Forbidden("No access to workspace"));
    }
    let rows = db
        .query(
            "SELECT id, name, color, created_at, updated_at FROM labels WHERE wid = $1",
            &[&id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to query labels: {e}");
            AppError::InternalServerError("Failed to query labels")
        })?;
    let mut labels = Vec::new();
    for row in rows {
        let label_id = row.get_uuid("id").map_err(|_| {
            tracing::error!("Failed to get label ID");
            AppError::InternalServerError("Failed to get label ID")
        })?;

        labels.push(LabelResponse {
            id: label_id,
            name: row.get("name"),
            color: row.get("color"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }
    Ok(Json(labels))
}

#[utoipa::path(
    post,
    path = "/{id}/labels",
    tag = "Label",
    description = "Create a new label in a workspace.",
    params(("id" = Uuid, Path, description = "Workspace unique identifier")),
    request_body = LabelCreateRequest,
    responses((status = 201, body = LabelResponse, description = "The created label"), (status = 403, description = "Insufficient permissions"))
)]
async fn create_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<LabelCreateRequest>,
) -> Result<Json<LabelResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&id);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create label",
            ));
        }
    }
    let row = db
        .query_one(
            "INSERT INTO labels (name, color, wid) VALUES ($1, $2, $3) RETURNING id, name, color, created_at, updated_at",
            &[&payload.name, &payload.color, &id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create label: {e}");
            AppError::InternalServerError("Failed to create label")
        })?;
    let label_id = row.get_uuid("id").map_err(|_| {
        tracing::error!("Failed to get label ID");
        AppError::InternalServerError("Failed to get label ID")
    })?;

    Ok(Json(LabelResponse {
        id: label_id,
        name: row.get("name"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    put,
    path = "/{id}/labels/{label_id}",
    tag = "Label",
    description = "Update a label in a workspace.",
    params(
        ("id" = Uuid, Path, description = "Workspace unique identifier"),
        ("label_id" = Uuid, Path, description = "Label unique identifier")
    ),
    request_body = LabelUpdateRequest,
    responses((status = 200, body = LabelResponse, description = "The updated label"), (status = 403, description = "Insufficient permissions"), (status = 400, description = "Invalid id or no fields to update"))
)]
async fn update_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path((id, label_id)): axum::extract::Path<(Uuid, Uuid)>,
    Json(payload): Json<LabelUpdateRequest>,
) -> Result<Json<LabelResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&id);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update label",
            ));
        }
    }
    let mut sets = vec![];
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![];
    let mut idx = 1;
    if let Some(name) = &payload.name {
        sets.push(format!("name = ${idx}"));
        params.push(name);
        idx += 1;
    }
    if let Some(color) = &payload.color {
        sets.push(format!("color = ${idx}"));
        params.push(color);
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let query = format!(
        "UPDATE labels SET {} WHERE id = ${} AND wid = ${} RETURNING id, name, color, created_at, updated_at",
        sets.join(", "),
        idx,
        idx + 1
    );
    params.push(&label_id);
    params.push(&id);
    let row = db.query_one(&query, &params).await.map_err(|e| {
        tracing::error!("Failed to update label: {e}");
        AppError::InternalServerError("Failed to update label")
    })?;

    Ok(Json(LabelResponse {
        id: label_id,
        name: row.get("name"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{id}/labels/{label_id}",
    tag = "Label",
    description = "Delete a label in a workspace.",
    params(
        ("id" = Uuid, Path, description = "Workspace unique identifier"),
        ("label_id" = Uuid, Path, description = "Label unique identifier")
    ),
    responses((status = 204, description = "Label deleted successfully"), (status = 403, description = "Insufficient permissions"), (status = 400, description = "Invalid id"))
)]
async fn delete_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path((id, label_id)): axum::extract::Path<(Uuid, Uuid)>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&id);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to delete label",
            ));
        }
    }
    db.execute(
        "DELETE FROM labels WHERE id = $1 AND wid = $2",
        &[&label_id, &id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to delete label: {e}");
        AppError::InternalServerError("Failed to delete label")
    })?;
    Ok(())
}
