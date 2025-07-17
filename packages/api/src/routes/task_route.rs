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
pub struct TaskResponse {
    pub id: String,
    pub wid: String,
    pub title: String,
    pub description: String,
    pub completed: bool,
    pub priority: i8,
    pub start_date: DateTime<Utc>,
    pub end_date: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct TaskCreateRequest {
    pub wid: String,
    pub title: String,
    pub description: String,
    pub priority: i8,
    pub start_date: DateTime<Utc>,
    pub end_date: DateTime<Utc>,
    pub project_id: String,
    pub project_lane_id: String,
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
    let wid = state
        .id_manager
        .decode(&payload.wid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let project_id = state
        .id_manager
        .decode(&payload.project_id)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let project_lane_id = state
        .id_manager
        .decode(&payload.project_lane_id)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let roles = user.roles.get(&wid);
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
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    let row = tx
        .query_one(
            "INSERT INTO tasks (wid, title, description, completed, priority, start_date, end_date) VALUES ($1, $2, $3, false, $4, $5, $6) RETURNING id, wid, title, description, completed, priority, start_date, end_date, created_at, updated_at",
            &[&wid, &payload.title, &payload.description, &payload.priority, &payload.start_date, &payload.end_date],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to create task"))?;
    let task_id = row.get::<&str, i32>("id");
    // Insert into project_tasks with correct ordering
    let max_project_order: Option<i32> = tx
        .query_opt(
            "SELECT MAX(project_order) FROM project_tasks WHERE project_id = $1",
            &[&project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to get project order"))?
        .and_then(|row| row.get(0));
    let project_order = max_project_order.map_or(0, |o| o + 1);
    let max_lane_order: Option<i32> = tx
        .query_opt(
            "SELECT MAX(project_lane_order) FROM project_tasks WHERE project_lane_id = $1",
            &[&project_lane_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to get lane order"))?
        .and_then(|row| row.get(0));
    let project_lane_order = max_lane_order.map_or(0, |o| o + 1);
    tx.query_one(
        "INSERT INTO project_tasks (wid, project_id, task_id, project_order, project_lane_id, project_lane_order, assigned_at, assigned_by) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7)",
        &[&wid, &project_id, &task_id, &project_order, &project_lane_id, &project_lane_order, &user.id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to create project_task relation"))?;
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    let sqid = state
        .id_manager
        .encode(task_id)
        .map_err(|_| AppError::InternalServerError("Failed to encode task ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(TaskResponse {
        id: sqid,
        wid: wid_sqid,
        title: row.get("title"),
        description: row.get("description"),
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
    pub completed: Option<bool>,
    pub priority: Option<i8>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
}

#[utoipa::path(
    put,
    path = "/{sqid}",
    tag = "Task",
    description = "Update a task. Only owner, admin, projectManager, or assigned member can update.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = TaskUpdateRequest,
    responses((status = 200, body = TaskResponse, description = "The updated task"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn update_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<TaskUpdateRequest>,
) -> Result<Json<TaskResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
    let is_assigned: bool = db
        .query_opt(
            "SELECT 1 FROM task_user_assignments WHERE task_id = $1 AND user_id = $2",
            &[&task_id, &user.id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to check assignment"))?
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
        sets.push(format!("title = ${}", idx));
        params.push(title);
        idx += 1;
    }
    if let Some(description) = &payload.description {
        sets.push(format!("description = ${}", idx));
        params.push(description);
        idx += 1;
    }
    if let Some(completed) = &payload.completed {
        sets.push(format!("completed = ${}", idx));
        params.push(completed);
        idx += 1;
    }
    if let Some(priority) = &payload.priority {
        sets.push(format!("priority = ${}", idx));
        params.push(priority);
        idx += 1;
    }
    if let Some(start_date) = &payload.start_date {
        sets.push(format!("start_date = ${}", idx));
        params.push(start_date);
        idx += 1;
    }
    if let Some(end_date) = &payload.end_date {
        sets.push(format!("end_date = ${}", idx));
        params.push(end_date);
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let set_clause = sets.join(", ");
    let mut query = format!(
        "UPDATE tasks SET {}, updated_at = NOW() WHERE id = ${} RETURNING id, wid, title, description, completed, priority, start_date, end_date, created_at, updated_at",
        set_clause, idx
    );
    params.push(&task_id);
    let row = db
        .query_one(&query, &params)
        .await
        .map_err(|_| AppError::InternalServerError("Failed to update task"))?;
    let sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode task ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(TaskResponse {
        id: sqid,
        wid: wid_sqid,
        title: row.get("title"),
        description: row.get("description"),
        completed: row.get("completed"),
        priority: row.get("priority"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{sqid}",
    tag = "Task",
    description = "Delete a task. Only owner, admin, or projectManager can delete.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    responses((status = 204, description = "Task deleted"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn delete_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    tx.execute(
        "DELETE FROM task_user_assignments WHERE task_id = $1",
        &[&task_id],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM task_label_relations WHERE task_id = $1",
        &[&task_id],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM task_task_relations WHERE parent_task_id = $1 OR child_task_id = $1",
        &[&task_id],
    )
    .await
    .ok();
    tx.execute("DELETE FROM project_tasks WHERE task_id = $1", &[&task_id])
        .await
        .ok();
    tx.execute("DELETE FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to delete task"))?;
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    Ok(axum::http::StatusCode::NO_CONTENT)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct AssignTaskRequest {
    pub user_id: String,
}

#[utoipa::path(
    post,
    path = "/{sqid}/assign",
    tag = "Task",
    description = "Assign a user to a task. Only owner, admin, or projectManager can assign.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = AssignTaskRequest,
    responses((status = 200, description = "User assigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or user not found"))
)]
async fn assign_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<AssignTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let assign_user_id = state
        .id_manager
        .decode(&payload.user_id)
        .map_err(|_| AppError::BadRequest("Invalid user id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
        .query_opt("SELECT 1 FROM users WHERE id = $1", &[&assign_user_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to check user"))?
        .is_some();
    if !exists {
        return Err(AppError::NotFound("User not found"));
    }
    db.execute(
        "INSERT INTO task_user_assignments (task_id, user_id, assigned_at, assigned_by) VALUES ($1, $2, NOW(), $3) ON CONFLICT (task_id, user_id) DO NOTHING",
        &[&task_id, &assign_user_id, &user.id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to assign user"))?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{sqid}/unassign",
    tag = "Task",
    description = "Unassign a user from a task. Only owner, admin, or projectManager can unassign.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = AssignTaskRequest,
    responses((status = 200, description = "User unassigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or user not found"))
)]
async fn unassign_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<AssignTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let unassign_user_id = state
        .id_manager
        .decode(&payload.user_id)
        .map_err(|_| AppError::BadRequest("Invalid user id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
        "DELETE FROM task_user_assignments WHERE task_id = $1 AND user_id = $2",
        &[&task_id, &unassign_user_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to unassign user"))?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelRequest {
    pub label_id: String,
}

#[utoipa::path(
    post,
    path = "/{sqid}/add_label",
    tag = "Task",
    description = "Add a label to a task. Only owner, admin, or projectManager can add.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or label not found"))
)]
async fn add_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<LabelRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let label_id = state
        .id_manager
        .decode(&payload.label_id)
        .map_err(|_| AppError::BadRequest("Invalid label id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
            &[&label_id, &wid],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to check label"))?
        .is_some();
    if !exists {
        return Err(AppError::NotFound("Label not found"));
    }
    db.execute(
        "INSERT INTO task_label_relations (task_id, label_id) VALUES ($1, $2) ON CONFLICT (task_id, label_id) DO NOTHING",
        &[&task_id, &label_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to add label"))?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{sqid}/remove_label",
    tag = "Task",
    description = "Remove a label from a task. Only owner, admin, or projectManager can remove.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task or label not found"))
)]
async fn remove_label(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<LabelRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let label_id = state
        .id_manager
        .decode(&payload.label_id)
        .map_err(|_| AppError::BadRequest("Invalid label id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
        "DELETE FROM task_label_relations WHERE task_id = $1 AND label_id = $2",
        &[&task_id, &label_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to remove label"))?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct RelationRequest {
    pub related_task_id: String,
}

#[utoipa::path(
    post,
    path = "/{sqid}/add_relation",
    tag = "Task",
    description = "Add a subtask relation. Only owner, admin, or projectManager can add.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn add_relation(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<RelationRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let related_task_id = state
        .id_manager
        .decode(&payload.related_task_id)
        .map_err(|_| AppError::BadRequest("Invalid related task id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
        "INSERT INTO task_task_relations (parent_task_id, child_task_id) VALUES ($1, $2) ON CONFLICT (parent_task_id, child_task_id) DO NOTHING",
        &[&task_id, &related_task_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to add relation"))?;
    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    post,
    path = "/{sqid}/remove_relation",
    tag = "Task",
    description = "Remove a subtask relation. Only owner, admin, or projectManager can remove.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task not found"))
)]
async fn remove_relation(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<RelationRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let related_task_id = state
        .id_manager
        .decode(&payload.related_task_id)
        .map_err(|_| AppError::BadRequest("Invalid related task id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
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
        "DELETE FROM task_task_relations WHERE parent_task_id = $1 AND child_task_id = $2",
        &[&task_id, &related_task_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to remove relation"))?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct MoveTaskRequest {
    pub project_id: String,
    pub project_lane_id: String,
}

#[utoipa::path(
    post,
    path = "/{sqid}/move",
    tag = "Task",
    description = "Move a task to another project/lane. Only owner, admin, or projectManager can move.",
    params(("sqid" = String, Path, description = "Task short unique identifier")),
    request_body = MoveTaskRequest,
    responses((status = 200, description = "Task moved"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Task, project, or lane not found"))
)]
async fn move_task(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<MoveTaskRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();
    let task_id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid task id"))?;
    let new_project_id = state
        .id_manager
        .decode(&payload.project_id)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let new_lane_id = state
        .id_manager
        .decode(&payload.project_lane_id)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let row = db
        .query_opt("SELECT wid FROM tasks WHERE id = $1", &[&task_id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch task"))?;
    let wid: i32 = match row {
        Some(row) => row.get("wid"),
        None => return Err(AppError::NotFound("Task not found")),
    };
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => return Err(AppError::Forbidden("Insufficient permissions to move task")),
    }
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    let exists = tx
        .query_opt(
            "SELECT 1 FROM projects WHERE id = $1 AND wid = $2",
            &[&new_project_id, &wid],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to check project"))?
        .is_some();
    if !exists {
        return Err(AppError::NotFound("Project not found"));
    }
    let exists = tx
        .query_opt(
            "SELECT 1 FROM project_lanes WHERE id = $1 AND project_id = $2",
            &[&new_lane_id, &new_project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to check lane"))?
        .is_some();
    if !exists {
        return Err(AppError::NotFound("Lane not found"));
    }
    let max_project_order: Option<i32> = tx
        .query_opt(
            "SELECT MAX(project_order) FROM project_tasks WHERE project_id = $1",
            &[&new_project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to get project order"))?
        .and_then(|row| row.get(0));
    let project_order = max_project_order.map_or(0, |o| o + 1);
    let max_lane_order: Option<i32> = tx
        .query_opt(
            "SELECT MAX(project_lane_order) FROM project_tasks WHERE project_lane_id = $1",
            &[&new_lane_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to get lane order"))?
        .and_then(|row| row.get(0));
    let project_lane_order = max_lane_order.map_or(0, |o| o + 1);
    tx.execute(
        "UPDATE project_tasks SET project_id = $1, project_order = $2, project_lane_id = $3, project_lane_order = $4 WHERE task_id = $5",
        &[&new_project_id, &project_order, &new_lane_id, &project_lane_order, &task_id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to move task"))?;
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    Ok(axum::http::StatusCode::OK)
}

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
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
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}
