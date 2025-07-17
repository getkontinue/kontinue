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
pub struct ProjectResponse {
    pub id: String,
    pub wid: String,
    pub title: String,
    pub description: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectCreateRequest {
    pub wid: String,
    pub title: String,
    pub description: String,
    pub color: String,
}

#[utoipa::path(
    post,
    path = "/",
    tag = "Project",
    description = "Create a new project in a workspace. Only owner, admin, or projectManager can create. Automatically creates a default lane.",
    request_body = ProjectCreateRequest,
    responses(
        (status = 201, body = ProjectResponse, description = "The created project"),
        (status = 403, description = "Insufficient permissions to create project")
    )
)]
async fn create_project(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<ProjectCreateRequest>,
) -> Result<Json<ProjectResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&payload.wid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create project",
            ));
        }
    }
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    let row = tx
        .query_one(
            "INSERT INTO projects (wid, title, description, color) VALUES ($1, $2, $3, $4) RETURNING id, wid, title, description, color, created_at, updated_at",
            &[&wid, &payload.title, &payload.description, &payload.color],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to create project"))?;
    let project_id = row.get::<&str, i32>("id");
    tx.query_one(
        "INSERT INTO project_lanes (wid, project_id, lane_order, title, description, color) VALUES ($1, $2, 0, $3, $4, $5)",
        &[&wid, &project_id, &"Default", &"", &payload.color],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to create default lane"))?;
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    let sqid = state
        .id_manager
        .encode(project_id)
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectResponse {
        id: sqid,
        wid: wid_sqid,
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    get,
    path = "/{sqid}",
    tag = "Project",
    description = "Get a project by its short unique identifier.",
    params(("sqid" = String, Path, description = "Project short unique identifier")),
    responses((status = 200, body = ProjectResponse, description = "Project details"), (status = 404, description = "Project not found"))
)]
async fn get_project(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<Json<ProjectResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let row = db
        .query_one(
            "SELECT id, wid, title, description, color, created_at, updated_at FROM projects WHERE id = $1",
            &[&id],
        )
        .await
        .map_err(|_| AppError::NotFound("Project not found"))?;
    let wid = row.get::<&str, i32>("wid");
    if !user.roles.contains_key(&wid) {
        return Err(AppError::Forbidden("No access to project"));
    }
    let sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(wid)
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectResponse {
        id: sqid,
        wid: wid_sqid,
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectUpdateRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub color: Option<String>,
}

#[utoipa::path(
    put,
    path = "/{sqid}",
    tag = "Project",
    description = "Update a project by its short unique identifier. Only owner, admin, or projectManager can update.",
    params(("sqid" = String, Path, description = "Project short unique identifier")),
    request_body = ProjectUpdateRequest,
    responses((status = 200, body = ProjectResponse, description = "The updated project"), (status = 403, description = "Insufficient permissions to update project"), (status = 400, description = "Invalid project id or no fields to update"))
)]
async fn update_project(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<ProjectUpdateRequest>,
) -> Result<Json<ProjectResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let row = db
        .query_one("SELECT wid FROM projects WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::NotFound("Project not found"))?;
    let wid = row.get::<&str, i32>("wid");
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update project",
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
    if let Some(description) = &payload.description {
        sets.push(format!("description = ${idx}"));
        params.push(description);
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
        "UPDATE projects SET {} WHERE id = ${} RETURNING id, wid, title, description, color, created_at, updated_at",
        sets.join(", "),
        idx
    );
    params.push(&id);
    let row = db
        .query_one(&query, &params)
        .await
        .map_err(|_| AppError::InternalServerError("Failed to update project"))?;
    let sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectResponse {
        id: sqid,
        wid: wid_sqid,
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{sqid}",
    tag = "Project",
    description = "Delete a project by its short unique identifier. Only owner or admin can delete.",
    params(("sqid" = String, Path, description = "Project short unique identifier")),
    responses((status = 204, description = "Project deleted successfully"), (status = 403, description = "Only owner or admin can delete project"), (status = 400, description = "Invalid project id"))
)]
async fn delete_project(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<(), AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let row = db
        .query_one("SELECT wid FROM projects WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::NotFound("Project not found"))?;
    let wid = row.get::<&str, i32>("wid");
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Only owner or admin can delete project",
            ));
        }
    }
    db.execute("DELETE FROM projects WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to delete project"))?;
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectLaneResponse {
    pub id: String,
    pub project_id: String,
    pub wid: String,
    pub lane_order: i32,
    pub title: String,
    pub description: String,
    pub color: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectLaneCreateRequest {
    pub project_id: String,
    pub wid: String,
    pub title: String,
    pub description: String,
    pub color: String,
}

#[utoipa::path(
    post,
    path = "/lanes",
    tag = "ProjectLane",
    description = "Create a new project lane. Only owner, admin, or projectManager can create.",
    request_body = ProjectLaneCreateRequest,
    responses((status = 201, body = ProjectLaneResponse, description = "The created project lane"), (status = 403, description = "Insufficient permissions"))
)]
async fn create_project_lane(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<ProjectLaneCreateRequest>,
) -> Result<Json<ProjectLaneResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let wid = state
        .id_manager
        .decode(&payload.wid)
        .map_err(|_| AppError::BadRequest("Invalid workspace id"))?;
    let project_id = state
        .id_manager
        .decode(&payload.project_id)
        .map_err(|_| AppError::BadRequest("Invalid project id"))?;
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create project lane",
            ));
        }
    }
    // Get the next lane_order
    let max_order: Option<i32> = db
        .query_opt(
            "SELECT MAX(lane_order) FROM project_lanes WHERE project_id = $1",
            &[&project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to get lane order"))?
        .and_then(|row| row.get(0));
    let lane_order = max_order.map_or(0, |o| o + 1);
    let row = db
        .query_one(
            "INSERT INTO project_lanes (wid, project_id, lane_order, title, description, color) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, project_id, wid, lane_order, title, description, color, created_at, updated_at",
            &[&wid, &project_id, &lane_order, &payload.title, &payload.description, &payload.color],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to create project lane"))?;
    let id = row.get::<&str, i32>("id");
    let id_sqid = state
        .id_manager
        .encode(id)
        .map_err(|_| AppError::InternalServerError("Failed to encode lane ID"))?;
    let project_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("project_id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectLaneResponse {
        id: id_sqid,
        project_id: project_sqid,
        wid: wid_sqid,
        lane_order: row.get("lane_order"),
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    get,
    path = "/lanes/{sqid}",
    tag = "ProjectLane",
    description = "Get a project lane by its short unique identifier.",
    params(("sqid" = String, Path, description = "Project lane short unique identifier")),
    responses((status = 200, body = ProjectLaneResponse, description = "Project lane details"), (status = 404, description = "Project lane not found"))
)]
async fn get_project_lane(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<Json<ProjectLaneResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let row = db
        .query_one("SELECT id, project_id, wid, lane_order, title, description, color, created_at, updated_at FROM project_lanes WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::NotFound("Project lane not found"))?;
    let wid = row.get::<&str, i32>("wid");
    if !user.roles.contains_key(&wid) {
        return Err(AppError::Forbidden("No access to project lane"));
    }
    let id_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode lane ID"))?;
    let project_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("project_id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(wid)
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectLaneResponse {
        id: id_sqid,
        project_id: project_sqid,
        wid: wid_sqid,
        lane_order: row.get("lane_order"),
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectLaneUpdateRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub color: Option<String>,
}

#[utoipa::path(
    put,
    path = "/lanes/{sqid}",
    tag = "ProjectLane",
    description = "Update a project lane by its short unique identifier. Only owner, admin, or projectManager can update.",
    params(("sqid" = String, Path, description = "Project lane short unique identifier")),
    request_body = ProjectLaneUpdateRequest,
    responses((status = 200, body = ProjectLaneResponse, description = "The updated project lane"), (status = 403, description = "Insufficient permissions to update project lane"), (status = 400, description = "Invalid lane id or no fields to update"))
)]
async fn update_project_lane(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<ProjectLaneUpdateRequest>,
) -> Result<Json<ProjectLaneResponse>, AppError> {
    let db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let row = db
        .query_one("SELECT wid FROM project_lanes WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::NotFound("Project lane not found"))?;
    let wid = row.get::<&str, i32>("wid");
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update project lane",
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
    if let Some(description) = &payload.description {
        sets.push(format!("description = ${idx}"));
        params.push(description);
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
        "UPDATE project_lanes SET {} WHERE id = ${} RETURNING id, project_id, wid, lane_order, title, description, color, created_at, updated_at",
        sets.join(", "),
        idx
    );
    params.push(&id);
    let row = db
        .query_one(&query, &params)
        .await
        .map_err(|_| AppError::InternalServerError("Failed to update project lane"))?;
    let id_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode lane ID"))?;
    let project_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("project_id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectLaneResponse {
        id: id_sqid,
        project_id: project_sqid,
        wid: wid_sqid,
        lane_order: row.get("lane_order"),
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/lanes/{sqid}",
    tag = "ProjectLane",
    description = "Delete a project lane by its short unique identifier. Only owner or admin can delete. Moves all tasks to lane 0. Denies if only one lane exists.",
    params(("sqid" = String, Path, description = "Project lane short unique identifier")),
    responses((status = 204, description = "Project lane deleted successfully"), (status = 403, description = "Only owner or admin can delete project lane"), (status = 400, description = "Invalid lane id or only one lane exists"))
)]
async fn delete_project_lane(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
) -> Result<(), AppError> {
    let mut db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let row = db
        .query_one(
            "SELECT wid, project_id, lane_order FROM project_lanes WHERE id = $1",
            &[&id],
        )
        .await
        .map_err(|_| AppError::NotFound("Project lane not found"))?;
    let wid = row.get::<&str, i32>("wid");
    let project_id = row.get::<&str, i32>("project_id");
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Only owner or admin can delete project lane",
            ));
        }
    }
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    let lanes = tx
        .query(
            "SELECT id, lane_order FROM project_lanes WHERE project_id = $1 ORDER BY lane_order ASC",
            &[&project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch lanes for reordering"))?;
    if lanes.len() <= 1 {
        return Err(AppError::BadRequest(
            "Cannot delete the only lane in a project",
        ));
    }
    let lane0 = lanes
        .iter()
        .find(|l| l.get::<&str, i32>("lane_order") == 0)
        .map(|l| l.get::<&str, i32>("id"));
    let target_lane = match lane0 {
        Some(lane_id) => lane_id,
        None => return Err(AppError::InternalServerError("No lane with order 0 found")),
    };
    tx.execute(
        "UPDATE project_tasks SET project_lane_id = $1 WHERE project_lane_id = $2",
        &[&target_lane, &id],
    )
    .await
    .map_err(|_| AppError::InternalServerError("Failed to move tasks to lane 0"))?;
    tx.execute("DELETE FROM project_lanes WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to delete project lane"))?;
    let lanes = tx
        .query(
            "SELECT id FROM project_lanes WHERE project_id = $1 ORDER BY lane_order ASC",
            &[&project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch lanes for reordering"))?;
    for (idx, lane) in lanes.iter().enumerate() {
        let lane_id = lane.get::<&str, i32>("id");
        tx.execute(
            "UPDATE project_lanes SET lane_order = $1 WHERE id = $2",
            &[&(idx as i32), &lane_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to reorder lanes"))?;
    }
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct ProjectLaneMoveRequest {
    pub new_order: i32,
}

#[utoipa::path(
    post,
    path = "/lanes/{sqid}/move",
    tag = "ProjectLane",
    description = "Move a project lane to a new order. Only owner, admin, or projectManager can move. Uses transaction for atomic reordering.",
    params(("sqid" = String, Path, description = "Project lane short unique identifier")),
    request_body = ProjectLaneMoveRequest,
    responses((status = 200, body = ProjectLaneResponse, description = "The moved project lane"), (status = 403, description = "Insufficient permissions to move project lane"), (status = 400, description = "Invalid lane id or order"))
)]
async fn move_project_lane(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(sqid): axum::extract::Path<String>,
    Json(payload): Json<ProjectLaneMoveRequest>,
) -> Result<Json<ProjectLaneResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();
    let id = state
        .id_manager
        .decode(&sqid)
        .map_err(|_| AppError::BadRequest("Invalid lane id"))?;
    let row = db
        .query_one(
            "SELECT wid, project_id, lane_order FROM project_lanes WHERE id = $1",
            &[&id],
        )
        .await
        .map_err(|_| AppError::NotFound("Project lane not found"))?;
    let wid = row.get::<&str, i32>("wid");
    let project_id = row.get::<&str, i32>("project_id");
    let roles = user.roles.get(&wid);
    match roles {
        Some(roles)
            if roles
                .iter()
                .any(|r| r == "owner" || r == "admin" || r == "projectManager") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to move project lane",
            ));
        }
    }
    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;
    let lanes = tx
        .query(
            "SELECT id FROM project_lanes WHERE project_id = $1 ORDER BY lane_order ASC",
            &[&project_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch lanes for reordering"))?;
    let total = lanes.len() as i32;
    if payload.new_order < 0 || payload.new_order >= total {
        return Err(AppError::BadRequest("Invalid new order for lane"));
    }
    let mut lane_ids: Vec<i32> = lanes.iter().map(|l| l.get::<&str, i32>("id")).collect();
    if let Some(pos) = lane_ids.iter().position(|&x| x == id) {
        lane_ids.remove(pos);
    }
    lane_ids.insert(payload.new_order as usize, id);
    for (idx, lane_id) in lane_ids.iter().enumerate() {
        tx.execute(
            "UPDATE project_lanes SET lane_order = $1 WHERE id = $2",
            &[&(idx as i32), lane_id],
        )
        .await
        .map_err(|_| AppError::InternalServerError("Failed to reorder lanes"))?;
    }
    let row = tx
        .query_one("SELECT id, project_id, wid, lane_order, title, description, color, created_at, updated_at FROM project_lanes WHERE id = $1", &[&id])
        .await
        .map_err(|_| AppError::InternalServerError("Failed to fetch updated lane"))?;
    tx.commit()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to commit transaction"))?;
    let id_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode lane ID"))?;
    let project_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("project_id"))
        .map_err(|_| AppError::InternalServerError("Failed to encode project ID"))?;
    let wid_sqid = state
        .id_manager
        .encode(row.get::<&str, i32>("wid"))
        .map_err(|_| AppError::InternalServerError("Failed to encode workspace ID"))?;
    Ok(Json(ProjectLaneResponse {
        id: id_sqid,
        project_id: project_sqid,
        wid: wid_sqid,
        lane_order: row.get("lane_order"),
        title: row.get("title"),
        description: row.get("description"),
        color: row.get("color"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(create_project))
        .routes(routes!(get_project))
        .routes(routes!(update_project))
        .routes(routes!(delete_project))
        .routes(routes!(create_project_lane))
        .routes(routes!(get_project_lane))
        .routes(routes!(update_project_lane))
        .routes(routes!(delete_project_lane))
        .routes(routes!(move_project_lane))
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}
