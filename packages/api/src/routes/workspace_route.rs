use axum::{Extension, Json, extract::State, middleware::from_fn_with_state};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::{
    SharedState,
    middlewares::{self, auth::SessionUser},
    utils::errors::AppError,
};

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceResponse {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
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
    let db = state.db.get().await.unwrap();
    let rows = db
        .query(
            "SELECT id, name, description, created_at, updated_at FROM workspaces WHERE user_id = $1",
            &[&user.id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to query workspaces"))?;
    let mut workspaces = Vec::new();
    for row in rows {
        let id = row.get::<&str, i32>("id");
        let sqid = state
            .id_manager
            .encode(id)
            .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
        workspaces.push(WorkspaceResponse {
            id: sqid,
            name: row.get("name"),
            description: row.get("description"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }
    Ok(Json(workspaces))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceCreateRequest {
    pub name: String,
    pub description: Option<String>,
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
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<WorkspaceCreateRequest>,
) -> Result<Json<WorkspaceResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let row = db
        .query_one(
            "INSERT INTO workspaces (name, description, user_id) VALUES ($1, $2, $3) RETURNING id, name, description, created_at, updated_at",
            &[&payload.name, &payload.description, &user.id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to create workspace"))?;
    let id = row.get::<&str, i32>("id");
    let sqid = state
        .id_manager
        .encode(id)
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(WorkspaceResponse {
        id: sqid,
        name: row.get("name"),
        description: row.get("description"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct WorkspaceUpdateRequest {
    pub name: Option<String>,
    pub description: Option<String>,
}

#[utoipa::path(
    put,
    path = "/{sqid}",
    tag = "Workspace",
    description = "Update a workspace by its short unique identifier. Only Owner or Admin can update.",
    params(
        ("sqid" = String, Path, description = "Workspace short unique identifier")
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
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<WorkspaceUpdateRequest>,
) -> Result<Json<WorkspaceResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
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
    if let Some(description) = &payload.description {
        sets.push(format!("description = ${idx}"));
        params.push(description);
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let query = format!(
        "UPDATE workspaces SET {} WHERE id = ${} RETURNING id, name, description, created_at, updated_at",
        sets.join(", "),
        idx
    );
    params.push(&id);
    let row = db
        .query_one(&query, &params)
        .await
        .map_err(|_| AppError::InternalServerError("Failed to update workspace"))?;
    let sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(WorkspaceResponse {
        id: sqid,
        name: row.get("name"),
        description: row.get("description"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{sqid}",
    tag = "Workspace",
    description = "Delete a workspace by its short unique identifier. Only Owner can delete.",
    params(
        ("sqid" = String, Path, description = "Workspace short unique identifier")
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
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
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
        .map_err(|_| AppError::InternalServerError("Failed to delete workspace"))?;
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelResponse {
    pub id: String,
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
    path = "/{sqid}/labels",
    tag = "Label",
    description = "Get all labels for a workspace.",
    params(("sqid" = String, Path, description = "Workspace short unique identifier")),
    responses((status = 200, body = [LabelResponse], description = "List of labels for the workspace"))
)]
async fn get_labels(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<Json<Vec<LabelResponse>>, AppError> {
    let db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    // Only allow users with access to the workspace
    if !user.roles.contains_key(&wid) {
        return Err(AppError::Forbidden("No access to workspace"));
    }
    let rows = db
        .query(
            "SELECT id, name, color, created_at, updated_at FROM labels WHERE wid = $1",
            &[&wid],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to query labels"))?;
    let mut labels = Vec::new();
    for row in rows {
        let id = row.get::<&str, i32>("id");
        let sqid = state
            .id_manager
            .encode(id)
            .map_err(|_| AppError::InternalServerError("Failed to encode label ID"))?;
        labels.push(LabelResponse {
            id: sqid,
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
    path = "/{sqid}/labels",
    tag = "Label",
    description = "Create a new label in a workspace.",
    params(("sqid" = String, Path, description = "Workspace short unique identifier")),
    request_body = LabelCreateRequest,
    responses((status = 201, body = LabelResponse, description = "The created label"), (status = 403, description = "Insufficient permissions"))
)]
async fn create_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<LabelCreateRequest>,
) -> Result<Json<LabelResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create label",
            ));
        }
    }
    let row = db
        .query_one(
            "INSERT INTO labels (name, color, wid) VALUES ($1, $2, $3) RETURNING id, name, color, created_at, updated_at",
            &[&payload.name, &payload.color, &wid],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to create label"))?;
    let id = row.get::<&str, i32>("id");
    let sqid = state
        .id_manager
        .encode(id)
        .map_err(|_| AppError::InternalServerError("Failed to encode label ID"))?;
    Ok(Json(LabelResponse {
        id: sqid,
        name: row.get("name"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    put,
    path = "/{sqid}/labels/{label_sqid}",
    tag = "Label",
    description = "Update a label in a workspace.",
    params(
        ("sqid" = String, Path, description = "Workspace short unique identifier"),
        ("label_sqid" = String, Path, description = "Label short unique identifier")
    ),
    request_body = LabelUpdateRequest,
    responses((status = 200, body = LabelResponse, description = "The updated label"), (status = 403, description = "Insufficient permissions"), (status = 400, description = "Invalid id or no fields to update"))
)]
async fn update_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path((sqid, label_sqid)): axum::extract::Path<(String, String)>,
    Json(payload): Json<LabelUpdateRequest>,
) -> Result<Json<LabelResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let lid = state
        .id_manager
        .decode(&label_sqid)
        .map_err(|_| AppError::BadRequest("Invalid label id"))?;
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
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
    params.push(&lid);
    params.push(&wid);
    let row = db
        .query_one(&query, &params)
        .await
        .map_err(|_| AppError::InternalServerError("Failed to update label"))?;
    let sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode label ID"))?;
    Ok(Json(LabelResponse {
        id: sqid,
        name: row.get("name"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{sqid}/labels/{label_sqid}",
    tag = "Label",
    description = "Delete a label in a workspace.",
    params(
        ("sqid" = String, Path, description = "Workspace short unique identifier"),
        ("label_sqid" = String, Path, description = "Label short unique identifier")
    ),
    responses((status = 204, description = "Label deleted successfully"), (status = 403, description = "Insufficient permissions"), (status = 400, description = "Invalid id"))
)]
async fn delete_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path((sqid, label_sqid)): axum::extract::Path<(String, String)>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let lid = state
        .id_manager
        .decode(&label_sqid)
        .map_err(|_| AppError::BadRequest("Invalid label id"))?;
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to delete label",
            ));
        }
    }
    db.execute(
        "DELETE FROM labels WHERE id = $1 AND wid = $2",
        &[&lid, &wid],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to delete label"))?;
    Ok(())
}

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(get_workspaces))
        .routes(routes!(create_workspace))
        .routes(routes!(update_workspace))
        .routes(routes!(delete_workspace))
        .routes(routes!(get_labels))
        .routes(routes!(create_label))
        .routes(routes!(update_label))
        .routes(routes!(delete_label))
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}
