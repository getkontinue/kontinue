use std::collections::HashMap;

use axum::{
    Extension, Json,
    extract::{Path, State},
    middleware::from_fn_with_state,
};
use chrono::{DateTime, Utc};

use serde::{Deserialize, Serialize};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::{
    SharedState,
    middlewares::{self, auth::SessionUser},
    row_ext::RowExt,
    schemas::TaskMediaResponse,
    utils::{errors::AppError, storage::SignedUploadUrlResponse},
};

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(list_tasks))
        .routes(routes!(get_task))
        .routes(routes!(create_task))
        .routes(routes!(update_task))
        .routes(routes!(delete_task))
        .routes(routes!(assign_task))
        .routes(routes!(unassign_task))
        .routes(routes!(add_label))
        .routes(routes!(remove_label))
        .routes(routes!(add_relation))
        .routes(routes!(remove_relation))
        .routes(routes!(move_task))
        .routes(routes!(list_task_media))
        .routes(routes!(delete_task_media))
        .routes(routes!(generate_signed_upload_url))
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct TaskResponse {
    pub id: Uuid,
    pub wid: Uuid,
    pub title: String,
    pub description: String,
    pub description_json: serde_json::Value,
    pub completed: bool,
    pub priority: String,
    pub task_order: i32,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    get,
    path = "/",
    tag = "Task",
    description = "List all tasks in the current workspace.",
    responses((status = 200, body = [TaskResponse], description = "List of tasks"))
)]
async fn list_tasks(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
) -> Result<Json<Vec<TaskResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    let rows = db
        .query(
            "SELECT * FROM tasks WHERE wid = $1 ORDER BY task_order ASC",
            &[&user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list tasks: {e}");
            AppError::InternalServerError("Failed to list tasks")
        })?;
    let mut tasks = Vec::with_capacity(rows.len());
    for row in rows {
        tasks.push(TaskResponse {
            id: row.get("id"),
            wid: user.wid,
            title: row.get("title"),
            task_order: row.get("task_order"),
            description: row.get("description"),
            description_json: row.get("description_json"),
            completed: row.get("completed"),
            priority: row.get("priority"),
            start_date: row.get("start_date"),
            end_date: row.get("end_date"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }
    Ok(Json(tasks))
}

#[utoipa::path(
    get,
    path = "/{id}",
    tag = "Task",
    params(("id" = Uuid, Path, description = "Task short unique identifier")),
    description = "Get a task by ID.",
    responses((status = 200, body = TaskResponse, description = "The requested task"), (status = 404, description = "Task not found"))
)]
async fn get_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<Json<TaskResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    let row = db
        .query_one(
            "SELECT * FROM tasks WHERE id = $1 AND wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get task: {e}");
            AppError::InternalServerError("Failed to get task")
        })?;

    Ok(Json(TaskResponse {
        id: row.get("id"),
        wid: user.wid,
        title: row.get("title"),
        description: row.get("description"),
        description_json: row.get("description_json"),
        completed: row.get("completed"),
        priority: row.get("priority"),
        task_order: row.get("task_order"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct TaskCreateRequest {
    pub id: Option<Uuid>,
    pub title: String,
    pub project_id: Option<Uuid>,
}

#[utoipa::path(
    post,
    path = "/",
    tag = "Task",
    description = "Create a new task. Only owner, admin, or projectManager can create.",
    request_body = TaskCreateRequest,
    responses((status = 201, body = TaskResponse, description = "The created task"), (status = 403, description = "Insufficient permissions"))
)]
async fn create_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<TaskCreateRequest>,
) -> Result<Json<TaskResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create task",
            ));
        }
    }

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    tx.query(
        "UPDATE tasks SET task_order = task_order + 1 WHERE wid = $1",
        &[&user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update task order: {e}");
        AppError::InternalServerError("Failed to update task order")
    })?;

    let task_id = payload.id.unwrap_or_else(Uuid::new_v4);
    let row = tx
        .query_one(
            "INSERT INTO tasks (id, wid, title) VALUES ($1, $2, $3) RETURNING *",
            &[&task_id, &user.wid, &payload.title],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create task: {e}");
            AppError::InternalServerError("Failed to create task")
        })?;

    if let Some(project_id) = payload.project_id {
        let project_lane_id = tx
            .query_one(
                "SELECT id FROM project_lanes WHERE project_id = $1 AND wid = $2 AND lane_order = 0",
                &[&project_id, &user.wid],
            )
            .await
            .map_err(|e| {
                tracing::error!("Failed to get project lane: {e}");
                AppError::InternalServerError("Failed to get project lane")
            })?
            .optional_int("id")
            .map_err(|e| {
                tracing::error!("Failed to get project lane ID: {e}");
                AppError::InternalServerError("Failed to get project lane ID")
            })?;

        tx.execute("UPDATE project_tasks SET project_lane_order = project_lane_order + 1 WHERE project_lane_id = $1 AND wid = $2",
            &[&project_lane_id, &user.wid]).await.map_err(|e| {
                tracing::error!("Failed to update project task order: {e}");
                AppError::InternalServerError("Failed to update project task order")
            })?;

        tx.execute(
        "INSERT INTO project_tasks (wid, project_id, task_id, project_lane_id, project_lane_order, assigned_at, assigned_by) VALUES ($1, $2, $3, $4, 0, NOW(), $5)",
        &[&user.wid, &project_id, &task_id, &project_lane_id, &user.id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create project_task relation: {e}");
        AppError::InternalServerError("Failed to create project_task relation")
    })?;
    }

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    Ok(Json(TaskResponse {
        id: task_id,
        wid: user.wid,
        title: row.get("title"),
        description: row.get("description"),
        description_json: row.get("description_json"),
        task_order: 0,
        completed: row.get("completed"),
        priority: row.get("priority"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct TaskUpdateRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub description_json: Option<serde_json::Value>,
    pub completed: Option<bool>,
    pub priority: Option<String>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
}

#[utoipa::path(
    put,
    path = "/{id}",
    tag = "Task",
    description = "Update a task. Only owner, admin, projectManager, or assigned member can update.",
    params(("id" = Uuid, Path, description = "Task short unique identifier")),
    request_body = TaskUpdateRequest,
    responses((status = 200, body = TaskResponse, description = "The updated task"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn update_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<TaskUpdateRequest>,
) -> Result<Json<TaskResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    let is_assigned: bool = db
        .query_opt(
            "SELECT 1 FROM task_user_assignments WHERE task_id = $1 AND user_id = $2 AND wid = $3",
            &[&id, &user.id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check assignment: {e}");
            AppError::InternalServerError("Failed to check assignment")
        })?
        .is_some();
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        Some(roles) if roles.iter().any(|r| r == "member") && is_assigned => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update task",
            ));
        }
    }
    let mut sets = vec![];
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![];
    let mut idx = 1;
    if let Some(title) = &payload.title {
        sets.push(format!("title = ${idx}"));
        params.push(title);
        idx += 1;
    }

    if (payload.description.is_some() && payload.description_json.is_none())
        || (payload.description_json.is_some() && payload.description.is_none())
    {
        return Err(AppError::BadRequest(
            "When updating description, you must provide both description and description_json or neither",
        ));
    }
    if let Some(description) = &payload.description {
        sets.push(format!("description = ${idx}"));
        params.push(description);
        idx += 1;
    }
    if let Some(description_json) = &payload.description_json {
        sets.push(format!("description_json = ${idx}"));
        params.push(description_json);
        idx += 1;
    }

    if let Some(completed) = &payload.completed {
        sets.push(format!("completed = ${idx}"));
        params.push(completed);
        idx += 1;
    }
    if let Some(priority) = &payload.priority {
        sets.push(format!("priority = ${idx}"));
        params.push(priority);
        idx += 1;
    }
    if let Some(start_date) = &payload.start_date {
        sets.push(format!("start_date = ${idx}"));
        params.push(start_date);
        idx += 1;
    }
    if let Some(end_date) = &payload.end_date {
        sets.push(format!("end_date = ${idx}"));
        params.push(end_date);
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let set_clause = sets.join(", ");

    let query = format!(
        "UPDATE tasks SET {}, updated_at = NOW() WHERE id = ${} AND wid = ${} RETURNING *",
        set_clause,
        idx,
        idx + 1
    );
    params.push(&id);
    params.push(&user.wid);
    let row = db.query_one(&query, &params).await.map_err(|e| {
        tracing::error!("Failed to update task: {e}");
        AppError::InternalServerError("Failed to update task")
    })?;

    Ok(Json(TaskResponse {
        id,
        wid: user.wid,
        title: row.get("title"),
        description: row.get("description"),
        description_json: row.get("description_json"),
        completed: row.get("completed"),
        priority: row.get("priority"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        task_order: row.get("task_order"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{id}",
    tag = "Task",
    description = "Delete a task. Only owner, admin, or projectManager can delete.",
    params(("id" = Uuid, Path, description = "Task short unique identifier")),
    responses((status = 204, description = "Task deleted"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn delete_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to delete task",
            ));
        }
    }
    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let current_task = tx
        .query_opt(
            "SELECT * FROM tasks WHERE id = $1 AND wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check task existence: {e}");
            AppError::InternalServerError("Failed to check task existence")
        })?
        .ok_or(AppError::NotFound("Task not found"))?;

    tx.execute(
        "DELETE FROM task_user_assignments WHERE task_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM task_label_relations WHERE task_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM task_task_relations WHERE (parent_task_id = $1 OR child_task_id = $1) AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM project_tasks WHERE task_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM tasks WHERE id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to delete task: {e}");
        AppError::InternalServerError("Failed to delete task")
    })?;

    let current_order = current_task.get_int("task_order").map_err(|e| {
        tracing::error!("Failed to get task order: {e}");
        AppError::InternalServerError("Failed to get task order")
    })?;

    tx.query(
        "UPDATE tasks SET task_order = task_order - 1 WHERE wid = $1 AND task_order > $2",
        &[&user.wid, &current_order],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update task order: {e}");
        AppError::InternalServerError("Failed to update task order")
    })?;

    if let Some(project_id) = current_task.optional_int("project_id").map_err(|e| {
        tracing::error!("Failed to get project ID: {e}");
        AppError::InternalServerError("Failed to get project ID")
    })? {
        let project_lane_order = current_task.get_int("project_lane_order").map_err(|e| {
            tracing::error!("Failed to get project lane order: {e}");
            AppError::InternalServerError("Failed to get project lane order")
        })?;
        tx.query(
            "UPDATE project_tasks SET project_lane_order = project_lane_order - 1 WHERE project_id = $1 AND wid = $2 AND project_lane_order > $3",
            &[&project_id, &user.wid, &project_lane_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update project task order: {e}");
            AppError::InternalServerError("Failed to update project task order")
        })?;
    }

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;
    Ok(axum::http::StatusCode::NO_CONTENT)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct AssignTaskRequest {
    pub user_id: Uuid,
}

#[utoipa::path(
    post,
    path = "/{id}/assign",
    tag = "Task",
    description = "Assign a user to a task. Only owner, admin, or projectManager can assign.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = AssignTaskRequest,
    responses((status = 200, description = "User assigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or user not found"))
)]
async fn assign_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<AssignTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to assign task",
            ));
        }
    }
    let exists = db
        .query_opt(
            "SELECT 1 FROM users WHERE id = $1 AND wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check user: {e}");
            AppError::InternalServerError("Failed to check user")
        })?
        .is_some();
    if !exists {
        return Err(AppError::NotFound("User not found"));
    }
    db.execute(
        "INSERT INTO task_user_assignments (task_id, user_id, wid, assigned_at, assigned_by) VALUES ($1, $2, $3, NOW(), $4) ON CONFLICT (task_id, user_id, wid) DO NOTHING",
        &[&id, &payload.user_id, &user.wid, &user.id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to assign user: {e}");
        AppError::InternalServerError("Failed to assign user")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{id}/unassign",
    tag = "Task",
    description = "Unassign a user from a task. Only owner, admin, or projectManager can unassign.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = AssignTaskRequest,
    responses((status = 200, description = "User unassigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or user not found"))
)]
async fn unassign_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<AssignTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to unassign task",
            ));
        }
    }
    db.execute(
        "DELETE FROM task_user_assignments WHERE task_id = $1 AND user_id = $2 AND wid = $3",
        &[&id, &payload.user_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to unassign user: {e}");
        AppError::InternalServerError("Failed to unassign user")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelRequest {
    pub label_id: String,
}

#[utoipa::path(
    post,
    path = "/{id}/add_label",
    tag = "Task",
    description = "Add a label to a task. Only owner, admin, or projectManager can add.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or label not found"))
)]
async fn add_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<LabelRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => return Err(AppError::Forbidden("Insufficient permissions to add label")),
    }
    let exists = db
        .query_opt(
            "SELECT 1 FROM labels WHERE id = $1 AND wid = $2",
            &[&payload.label_id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check label: {e}");
            AppError::InternalServerError("Failed to check label")
        })?
        .is_some();
    if !exists {
        return Err(AppError::NotFound(
            "Label not found or not in user's workspace",
        ));
    }
    db.execute(
        "INSERT INTO task_label_relations (task_id, label_id, wid) VALUES ($1, $2, $3) ON CONFLICT (task_id, label_id, wid) DO NOTHING",
        &[&id, &payload.label_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to add label: {e}");
        AppError::InternalServerError("Failed to add label")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{id}/remove_label",
    tag = "Task",
    description = "Remove a label from a task. Only owner, admin, or projectManager can remove.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or label not found"))
)]
async fn remove_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<LabelRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to remove label",
            ));
        }
    }
    db.execute(
        "DELETE FROM task_label_relations WHERE task_id = $1 AND label_id = $2 AND wid = $3",
        &[&id, &payload.label_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to remove label: {e}");
        AppError::InternalServerError("Failed to remove label")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct RelationRequest {
    pub related_task_id: Uuid,
}

#[utoipa::path(
    post,
    path = "/{id}/add_relation",
    tag = "Task",
    description = "Add a subtask relation. Only owner, admin, or projectManager can add.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn add_relation(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<RelationRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to add relation",
            ));
        }
    }
    db.execute(
        "INSERT INTO task_task_relations (parent_task_id, child_task_id, wid) VALUES ($1, $2, $3) ON CONFLICT (parent_task_id, child_task_id, wid) DO NOTHING",
        &[&id, &payload.related_task_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to add relation: {e}");
        AppError::InternalServerError("Failed to add relation")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{id}/remove_relation",
    tag = "Task",
    description = "Remove a subtask relation. Only owner, admin, or projectManager can remove.",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn remove_relation(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<RelationRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to remove relation",
            ));
        }
    }
    db.execute(
        "DELETE FROM task_task_relations WHERE parent_task_id = $1 AND child_task_id = $2 AND wid = $3",
        &[&id, &payload.related_task_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to remove relation: {e}");
        AppError::InternalServerError("Failed to remove relation")
    })?;
    Ok(axum::http::StatusCode::OK)
}

async fn ensure_task_order(
    wid: &Uuid,
    tx: &tokio_postgres::Transaction<'_>,
) -> Result<(), AppError> {
    let rows = tx
        .query(
            "SELECT id, task_order FROM tasks WHERE wid = $1 ORDER BY task_order ASC",
            &[wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to ensure task order: {e}");
            AppError::InternalServerError("Failed to ensure task order")
        })?;

    for (index, row) in rows.iter().enumerate() {
        let id: Uuid = row.get("id");
        let current_order = row.get_int("task_order").map_err(|e| {
            tracing::error!("Failed to get task order: {e}");
            AppError::InternalServerError("Failed to get task order")
        })?;
        if current_order != index as i32 {
            tx.execute(
                "UPDATE tasks SET task_order = $1 WHERE id = $2 AND wid = $3",
                &[&(index as i32), &id, wid],
            )
            .await
            .map_err(|e| {
                tracing::error!("Failed to update task order: {e}");
                AppError::InternalServerError("Failed to update task order")
            })?;
        }
    }
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct MoveTaskRequest {
    pub to_index: i32,
    pub from_index: i32,
}

#[utoipa::path(
    post,
    path = "/{id}/move",
    tag = "Task",
    description = "Change task order",
    params(("id" = Uuid, Path, description = "Task unique identifier")),
    request_body = MoveTaskRequest,
    responses((status = 200, description = "Task moved"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task, project, or lane not found"))
)]
async fn move_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<MoveTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let current_task = tx
        .query_one(
            "SELECT * FROM tasks WHERE id = $1 AND wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check task existence: {e}");
            AppError::NotFound("Task not found")
        })?;

    let current_order = current_task.get_int("task_order").map_err(|e| {
        tracing::error!("Failed to get task order: {e}");
        AppError::InternalServerError("Failed to get task order")
    })?;
    let new_order = payload.to_index;

    if new_order == current_order {
        return Ok(axum::http::StatusCode::OK);
    }
    if new_order < 0 {
        return Err(AppError::BadRequest("Invalid task order index"));
    }
    if new_order > current_order {
        tx.query(
            "UPDATE tasks SET task_order = task_order - 1 WHERE wid = $1 AND task_order > $2 AND task_order <= $3",
            &[&user.wid, &current_order, &new_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update task order: {e}");
            AppError::InternalServerError("Failed to update task order")
        })?;
    } else {
        tx.query(
            "UPDATE tasks SET task_order = task_order + 1 WHERE wid = $1 AND task_order < $2 AND task_order >= $3",
            &[&user.wid, &current_order, &new_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update task order: {e}");
            AppError::InternalServerError("Failed to update task order")
        })?;
    }

    tx.execute(
        "UPDATE tasks SET task_order = $1 WHERE id = $2 AND wid = $3",
        &[&new_order, &id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to move task: {e}");
        AppError::InternalServerError("Failed to move task")
    })?;

    ensure_task_order(&user.wid, &tx).await?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    get,
    path = "/{id}/media",
    tag = "Task",
    params(("id" = Uuid, Path, description = "Task ID")),
    description = "List all media attachments for a task.",
    responses((status = 200, body = [TaskMediaResponse], description = "List of media attachments"))
)]
async fn list_task_media(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(task_id): Path<Uuid>,
) -> Result<Json<Vec<TaskMediaResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify task exists and user has access
    let _task = db
        .query_one(
            "SELECT id FROM tasks WHERE id = $1 AND wid = $2",
            &[&task_id, &user.wid],
        )
        .await
        .map_err(|_| AppError::NotFound("Task not found"))?;

    let rows = db
        .query(
            "SELECT * FROM task_media WHERE task_id = $1 AND wid = $2 ORDER BY created_at ASC",
            &[&task_id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list task media: {e}");
            AppError::InternalServerError("Failed to list task media")
        })?;

    let mut media = Vec::with_capacity(rows.len());
    for row in rows {
        let file_path = row.get_string("file_path").map_err(|e| {
            tracing::error!("Failed to get file URL: {e}");
            AppError::InternalServerError("Failed to get file URL")
        })?;
        let file_url = state.storage.get_url(&file_path);
        let thumbnail_path = row.optional_string("thumbnail_path").map_err(|e| {
            tracing::error!("Failed to get thumbnail URL: {e}");
            AppError::InternalServerError("Failed to get thumbnail URL")
        })?;
        let thumbnail_url = match thumbnail_path {
            Some(path) => Some(state.storage.get_url(&path)),
            None => None,
        };

        media.push(TaskMediaResponse {
            id: row.get("id"),
            task_id: row.get("task_id"),
            file_name: row.get("file_name"),
            file_url,
            status: row.get("status"),
            file_type: row.get("file_type"),
            mime_type: row.get("mime_type"),
            file_size: row.get("file_size"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
            blurhash: row.get("blurhash"),
            thumbnail_url,
        });
    }

    Ok(Json(media))
}

#[utoipa::path(
    delete,
    path = "/{id}/media/{media_id}",
    tag = "Task",
    params(
        ("id" = Uuid, Path, description = "Task ID"),
        ("media_id" = Uuid, Path, description = "Media ID")
    ),
    description = "Delete a media attachment from a task.",
    responses(
        (status = 204, description = "Media deleted successfully"),
        (status = 404, description = "Task or media not found")
    )
)]
async fn delete_task_media(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path((task_id, media_id)): Path<(Uuid, Uuid)>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    // Get media record and verify access
    let media_row = db
        .query_one(
            "SELECT file_path FROM task_media WHERE id = $1 AND task_id = $2 AND wid = $3",
            &[&media_id, &task_id, &user.wid],
        )
        .await
        .map_err(|_| AppError::NotFound("Media not found"))?;

    let file_path: String = media_row.get("file_path");

    // Delete file from storage
    if let Err(e) = state.storage.delete(&file_path).await {
        tracing::warn!("Failed to delete file from storage: {:?}", e);
        // Continue with database deletion even if file deletion fails
    }

    // Delete from database
    db.execute(
        "DELETE FROM task_media WHERE id = $1 AND task_id = $2 AND wid = $3",
        &[&media_id, &task_id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to delete media record: {e}");
        AppError::InternalServerError("Failed to delete media record")
    })?;

    Ok(axum::http::StatusCode::NO_CONTENT)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct GenerateSignedUploadRequest {
    pub file_name: String,
    pub file_type: String,
    pub file_size: i64,
}

#[utoipa::path(
    post,
    path = "/{id}/media/signed-upload",
    tag = "Task",
    params(("id" = Uuid, Path, description = "Task ID")),
    description = "Generate a signed URL for uploading media to a task.",
    request_body = GenerateSignedUploadRequest,
    responses(
        (status = 200, body = SignedUploadUrlResponse, description = "Signed upload URL generated"),
        (status = 404, description = "Task not found")
    )
)]
async fn generate_signed_upload_url(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(task_id): Path<Uuid>,
    Json(payload): Json<GenerateSignedUploadRequest>,
) -> Result<Json<SignedUploadUrlResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify task exists and user has access
    let _task = db
        .query_one(
            "SELECT id FROM tasks WHERE id = $1 AND wid = $2",
            &[&task_id, &user.wid],
        )
        .await
        .map_err(|_| AppError::NotFound("Task not found"))?;

    // Generate unique filename to avoid conflicts
    let unique_id = Uuid::new_v4();
    let normalised_file_name = payload
        .file_name
        .replace(|c: char| !c.is_alphanumeric() && c != '.', "_");
    let unique_filename = format!("{unique_id}_{normalised_file_name}");
    let file_key = std::path::Path::new("workspaces")
        .join(user.wid.to_string())
        .join("tasks")
        .join(task_id.to_string())
        .join(unique_filename);

    // Determine file type and mime type
    let mime_type = &payload.file_type;
    let file_type = if mime_type.starts_with("image/") {
        "image"
    } else {
        "file"
    };

    // Save media record to database
    let row = db
        .query_one(
            "INSERT INTO task_media (task_id, wid, file_name, file_path, file_type, mime_type, file_size)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *",
            &[
                &task_id,
                &user.wid,
                &payload.file_name,
                &file_key.to_string_lossy().to_string(),
                &file_type,
                &mime_type,
                &payload.file_size,
            ],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to save media record: {}", e);
            AppError::InternalServerError("Failed to save media record")
        })?;

    // Generate signed upload URL using storage driver
    let signed_url = state
        .storage
        .generate_signed_upload_url(&file_key, &payload.file_type, &state.settings)
        .map_err(|e| {
            tracing::error!("Failed to generate signed upload URL: {:?}", e);
            AppError::InternalServerError("Failed to generate signed upload URL")
        })?;

    let mut headers = HashMap::new();
    headers.insert("Content-Type".to_string(), payload.file_type.to_string());

    Ok(Json(SignedUploadUrlResponse {
        media_id: row.get("id"),
        upload_url: signed_url,
        method: "PUT".to_string(),
        headers,
    }))
}
