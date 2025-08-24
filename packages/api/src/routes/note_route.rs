use std::collections::HashMap;

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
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
    routes::workspace_route::LabelResponse,
    row_ext::RowExt,
    schemas::{
        note_media_schema::NoteMediaResponse,
        note_schema::{NotePriority, NoteType},
    },
    utils::{
        errors::AppError, notifications::create_notification, storage::SignedUploadUrlResponse,
    },
};

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .routes(routes!(list_notes))
        .routes(routes!(get_note))
        .routes(routes!(create_note))
        .routes(routes!(update_note))
        .routes(routes!(delete_note))
        .routes(routes!(assign_note))
        .routes(routes!(unassign_note))
        .routes(routes!(list_assigned_users))
        .routes(routes!(add_label))
        .routes(routes!(remove_label))
        .routes(routes!(add_relation))
        .routes(routes!(remove_relation))
        .routes(routes!(list_relations))
        .routes(routes!(move_note))
        .routes(routes!(list_note_media))
        .routes(routes!(delete_note_media))
        .routes(routes!(generate_signed_upload_url))
        .route_layer(from_fn_with_state(state.clone(), middlewares::auth))
}
#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct PaginatedNotesParams {
    pub page: Option<i64>,
    pub term: Option<String>,
    pub project_id: Option<Uuid>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct NoteResponse {
    pub id: Uuid,
    pub wid: Uuid,
    pub title: String,
    pub content: String,
    pub content_json: serde_json::Value,
    pub note_type: NoteType,
    pub completed: bool,
    pub priority: NotePriority,
    pub note_order: i32,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub project_id: Option<Uuid>,
    pub relationships: Vec<NoteRelationResponse>,
    pub members: Vec<AssignedUserResponse>,
    pub labels: Vec<LabelResponse>,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct PaginatedNoteResponse {
    pub notes: Vec<NoteResponse>,
    pub next_page_available: bool,
    pub prev_page_available: bool,
    pub page: i64,
    pub total_pages: i64,
    pub total_count: i64,
}

#[utoipa::path(
    get,
    path = "/",
    tag = "Note",
    description = "List all notes in the current workspace.",
    params(
        ("page" = i64, Query, description = "Page number for pagination"),
        ("term" = Option<String>, Query, description = "Search query for note title or content"),
        ("project_id" = Option<Uuid>, Query, description = "Filter notes by project ID")
    ),
    responses((status = 200, body = PaginatedNoteResponse, description = "List of notes"))
)]
async fn list_notes(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Query(query_params): Query<PaginatedNotesParams>,
) -> Result<Json<PaginatedNoteResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    let page = query_params.page.unwrap_or(1);

    let mut where_clause = String::from("WHERE n.wid = $1");
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![&user.wid];
    let mut idx = 2;

    let search_term_owned: Option<String>;
    if let Some(term) = query_params.term.clone() {
        where_clause = format!("{where_clause} AND (n.title ~* ${idx} OR n.content ~* ${idx})");
        search_term_owned = Some(term);
        params.push(search_term_owned.as_ref().unwrap());
        idx += 1;
    }

    let project_id_owned: Option<Uuid>;
    if let Some(project_id) = query_params.project_id {
        where_clause = format!("{where_clause} AND pn.project_id = ${idx}");
        project_id_owned = Some(project_id);
        params.push(project_id_owned.as_ref().unwrap());
        idx += 1;
    }

    let notes_per_page = 20;
    let offset = (page - 1) * notes_per_page;
    params.push(&offset);

    let rows = db
        .query(
            &format!(
                "SELECT n.*, pn.project_id
             FROM notes n
             LEFT JOIN project_notes pn ON n.id = pn.note_id AND n.wid = pn.wid
             {where_clause}
             ORDER BY n.note_order ASC
             LIMIT {notes_per_page} OFFSET ${idx}"
            ),
            &params,
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to search notes: {e}");
            AppError::InternalServerError("Failed to search notes")
        })?;

    let total_count: i64 = db
        .query_one(
            &format!(
                "SELECT COUNT(*) FROM notes n
             LEFT JOIN project_notes pn ON n.id = pn.note_id AND n.wid = pn.wid
             {where_clause}"
            ),
            &params[0..idx - 1], // Use the same params except the page offset
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to count notes: {e}");
            AppError::InternalServerError("Failed to count notes")
        })?
        .get(0);
    let total_pages = (total_count as f64 / notes_per_page as f64).ceil() as i64;
    let next_page_available = page < total_pages;
    let prev_page_available = page > 1;

    let mut notes = Vec::with_capacity(rows.len());
    for row in rows {
        let note_id: Uuid = row.get("id");
        let relationships = get_note_relationships(&**db, note_id, user.wid).await?;
        let members = get_note_members(&**db, note_id, user.wid).await?;
        let labels = get_note_labels(&**db, note_id, user.wid).await?;

        notes.push(NoteResponse {
            id: note_id,
            wid: user.wid,
            title: row.get("title"),
            note_type: row.get("note_type"),
            note_order: row.get("note_order"),
            content: row.get("content"),
            content_json: row.get("content_json"),
            completed: row.get("completed"),
            priority: row.get("priority"),
            start_date: row.get("start_date"),
            end_date: row.get("end_date"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
            project_id: row.get("project_id"),
            relationships,
            members,
            labels,
        });
    }
    Ok(Json(PaginatedNoteResponse {
        notes,
        next_page_available,
        prev_page_available,
        page,
        total_pages,
        total_count,
    }))
}

#[utoipa::path(
    get,
    path = "/{id}",
    tag = "Note",
    params(("id" = Uuid, Path, description = "Note short unique identifier")),
    description = "Get a note by ID.",
    responses((status = 200, body = NoteResponse, description = "The requested note"), (status = 404, description = "Note not found"))
)]
async fn get_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<Json<NoteResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    let row = db
        .query_one(
            "SELECT n.*, pn.project_id
             FROM notes n
             LEFT JOIN project_notes pn ON n.id = pn.note_id AND n.wid = pn.wid
             WHERE n.id = $1 AND n.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get note: {e}");
            AppError::InternalServerError("Failed to get note")
        })?;

    let note_id = row.get("id");
    let relationships = get_note_relationships(&**db, note_id, user.wid).await?;
    let members = get_note_members(&**db, note_id, user.wid).await?;
    let labels = get_note_labels(&**db, note_id, user.wid).await?;

    Ok(Json(NoteResponse {
        id: note_id,
        wid: user.wid,
        title: row.get("title"),
        content: row.get("content"),
        content_json: row.get("content_json"),
        completed: row.get("completed"),
        priority: row.get("priority"),
        note_order: row.get("note_order"),
        note_type: row.get("note_type"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
        project_id: row.get("project_id"),
        relationships,
        members,
        labels,
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct NoteCreateRequest {
    pub id: Option<Uuid>,
    pub title: String,
    pub project_id: Option<Uuid>,
}

#[utoipa::path(
    post,
    path = "/",
    tag = "Note",
    description = "Create a new note. Only owner and admin can create.",
    request_body = NoteCreateRequest,
    responses((status = 201, body = NoteResponse, description = "The created note"), (status = 403, description = "Insufficient permissions"))
)]
async fn create_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<NoteCreateRequest>,
) -> Result<Json<NoteResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to create note",
            ));
        }
    }

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    tx.query(
        "UPDATE notes SET note_order = note_order + 1 WHERE wid = $1",
        &[&user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update note order: {e}");
        AppError::InternalServerError("Failed to update note order")
    })?;

    let note_id = payload.id.unwrap_or_else(Uuid::new_v4);
    let row = tx
        .query_one(
            "INSERT INTO notes (id, wid, title) VALUES ($1, $2, $3) RETURNING *",
            &[&note_id, &user.wid, &payload.title],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create note: {e}");
            AppError::InternalServerError("Failed to create note")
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
            .get_uuid("id")
            .map_err(|e| {
                tracing::error!("Failed to get project lane ID: {e}");
                AppError::InternalServerError("Failed to get project lane ID")
            })?;

        tx.execute("UPDATE project_notes SET project_lane_order = project_lane_order + 1 WHERE project_lane_id = $1 AND wid = $2",
            &[&project_lane_id, &user.wid]).await.map_err(|e| {
                tracing::error!("Failed to update project note order: {e}");
                AppError::InternalServerError("Failed to update project note order")
            })?;

        tx.execute(
        "INSERT INTO project_notes (wid, project_id, note_id, project_lane_id, project_lane_order, assigned_at, assigned_by) VALUES ($1, $2, $3, $4, 0, NOW(), $5)",
        &[&user.wid, &project_id, &note_id, &project_lane_id, &user.id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create project_note relation: {e}");
        AppError::InternalServerError("Failed to create project_note relation")
    })?;
    }

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    // Create notifications for other workspace members
    let workspace_members = state
        .db
        .get()
        .await
        .unwrap()
        .query(
            "SELECT DISTINCT u.id, u.name FROM users u
             JOIN user_roles ur ON u.id = ur.user_id
             WHERE ur.wid = $1 AND u.id != $2",
            &[&user.wid, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get workspace members: {e}");
            // Don't fail the request if notification creation fails
        });

    if let Ok(members) = workspace_members {
        for member_row in members {
            let recipient_id: Uuid = member_row.get("id");
            let recipient_name: String = member_row.get("name");

            let subject = format!("{} created a new note", user.name);
            let content = format!("New note '{}' was created by {}", payload.title, user.name);
            let notification_type = "note_created".to_string();
            let path = Some(format!("/notes/{note_id}"));

            if let Err(e) = create_notification(
                &state.db,
                user.wid,
                recipient_id,
                subject,
                content,
                notification_type,
                path,
                None,
            )
            .await
            {
                tracing::warn!(
                    "Failed to create notification for user {}: {:?}",
                    recipient_name,
                    e
                );
            }
        }
    }

    Ok(Json(NoteResponse {
        id: note_id,
        wid: user.wid,
        title: row.get("title"),
        content: row.get("content"),
        content_json: row.get("content_json"),
        note_order: 0,
        note_type: row.get("note_type"),
        completed: row.get("completed"),
        priority: row.get("priority"),
        project_id: payload.project_id,
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
        relationships: vec![], // New note has no relationships yet
        members: vec![],       // New note has no members yet
        labels: vec![],        // New note has no labels yet
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct NoteUpdateRequest {
    pub content: Option<String>,
    pub content_json: Option<serde_json::Value>,
    pub completed: Option<bool>,
    pub priority: Option<NotePriority>,
    pub note_type: Option<NoteType>,
    pub start_date: Option<DateTime<Utc>>,
    pub end_date: Option<DateTime<Utc>>,
    pub project_id: Option<Uuid>,
}

#[utoipa::path(
    put,
    path = "/{id}",
    tag = "Note",
    description = "Update a note. Supports changing project assignment with automatic reordering. Only owner, admin, or assigned member can update.",
    params(("id" = Uuid, Path, description = "Note short unique identifier")),
    request_body = NoteUpdateRequest,
    responses((status = 200, body = NoteResponse, description = "The updated note"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note not found"))
)]
async fn update_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<NoteUpdateRequest>,
) -> Result<Json<NoteResponse>, AppError> {
    let mut db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    let is_assigned: bool = db
        .query_opt(
            "SELECT 1 FROM note_user_assignments WHERE note_id = $1 AND user_id = $2 AND wid = $3",
            &[&id, &user.id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check assignment: {e}");
            AppError::InternalServerError("Failed to check assignment")
        })?
        .is_some();
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        Some(roles) if roles.iter().any(|r| r == "member") && is_assigned => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to update note",
            ));
        }
    }
    let mut sets = vec![];
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![];
    let mut idx = 1;

    if (payload.content.is_some() && payload.content_json.is_none())
        || (payload.content_json.is_some() && payload.content.is_none())
    {
        return Err(AppError::BadRequest(
            "When updating content, you must provide both content and content_json or neither",
        ));
    }

    let title;
    if let Some(content) = &payload.content {
        sets.push(format!("content = ${idx}"));
        params.push(content);
        idx += 1;

        title = content.lines().next().unwrap_or("").trim().to_string();
        sets.push(format!("title = ${idx}"));
        params.push(&title);
        idx += 1;
    }
    if let Some(content_json) = &payload.content_json {
        sets.push(format!("content_json = ${idx}"));
        params.push(content_json);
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
    if let Some(note_type) = &payload.note_type {
        sets.push(format!("note_type = ${idx}"));
        params.push(note_type);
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
    if sets.is_empty() && payload.project_id.is_none() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let current_note = tx
        .query_one(
            "SELECT n.*, pn.project_id
             FROM notes n
             LEFT JOIN project_notes pn ON n.id = pn.note_id AND n.wid = pn.wid
             WHERE n.id = $1 AND n.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get current note: {e}");
            AppError::InternalServerError("Failed to get current note")
        })?;

    let current_project_id: Option<Uuid> = current_note.get("project_id");

    if !sets.is_empty() {
        let set_clause = sets.join(", ");
        let query = format!(
            "UPDATE notes SET {}, updated_at = NOW() WHERE id = ${} AND wid = ${} RETURNING *",
            set_clause,
            idx,
            idx + 1
        );
        params.push(&id);
        params.push(&user.wid);
        let _update_result = tx.query_one(&query, &params).await.map_err(|e| {
            tracing::error!("Failed to update note: {e}");
            AppError::InternalServerError("Failed to update note")
        })?;
    }

    // Handle project changes only when project_id field is provided and different
    if let Some(new_project_id) = payload.project_id {
        if current_project_id != Some(new_project_id) {
            if current_project_id.is_some() {
                remove_note_from_project(&tx, id, &user.wid).await?;
            }
            add_note_to_project(&tx, id, new_project_id, &user.wid, &user.id).await?;
        }
    }

    // Check if workspace has orderToTopOnEdit setting enabled and content was updated
    let workspace_settings_result = tx
        .query_opt(
            "SELECT settings FROM workspaces WHERE id = $1",
            &[&user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get workspace settings: {e}");
            AppError::InternalServerError("Failed to get workspace settings")
        })?;

    if let Some(settings_row) = workspace_settings_result {
        if let Some(settings_value) = settings_row.get::<_, Option<serde_json::Value>>("settings") {
            if let Some(settings_obj) = settings_value.as_object() {
                if let Some(notes_settings) = settings_obj.get("notes").and_then(|v| v.as_object())
                {
                    if let Some(order_to_top) = notes_settings
                        .get("orderToTopOnEdit")
                        .and_then(|v| v.as_bool())
                    {
                        if order_to_top {
                            // Move note to position 0 and shift others down
                            let _ = tx.execute(
                                    "UPDATE notes SET note_order = note_order + 1 WHERE wid = $1 AND note_order >= 0 AND id != $2",
                                    &[&user.wid, &id]
                                ).await.map_err(|e| {
                                    tracing::error!("Failed to shift note orders: {e}");
                                    // Don't fail the update if reordering fails
                                });

                            let _ = tx
                                .execute(
                                    "UPDATE notes SET note_order = 0 WHERE id = $1 AND wid = $2",
                                    &[&id, &user.wid],
                                )
                                .await
                                .map_err(|e| {
                                    tracing::error!("Failed to move note to top: {e}");
                                    // Don't fail the update if reordering fails
                                });
                        }
                    }
                }
            }
        }
    }

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    // Get the updated note with project information
    let row = state
        .db
        .get()
        .await
        .unwrap()
        .query_one(
            "SELECT n.*, pn.project_id
             FROM notes n
             LEFT JOIN project_notes pn ON n.id = pn.note_id AND n.wid = pn.wid
             WHERE n.id = $1 AND n.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get updated note: {e}");
            AppError::InternalServerError("Failed to get updated note")
        })?;

    // Create notifications if note was marked as completed
    if let Some(completed) = &payload.completed {
        if *completed {
            let workspace_members = state
                .db
                .get()
                .await
                .unwrap()
                .query(
                    "SELECT DISTINCT u.id, u.name FROM users u
                     JOIN user_roles ur ON u.id = ur.user_id
                     WHERE ur.wid = $1 AND u.id != $2",
                    &[&user.wid, &user.id],
                )
                .await
                .map_err(|e| {
                    tracing::error!("Failed to get workspace members: {e}");
                    // Don't fail the request if notification creation fails
                });

            if let Ok(members) = workspace_members {
                let note_title: String = row.get("title");
                for member_row in members {
                    let recipient_id: Uuid = member_row.get("id");
                    let recipient_name: String = member_row.get("name");

                    let subject = format!("{} completed a note", user.name);
                    let content = format!(
                        "Note '{}' was marked as completed by {}",
                        note_title, user.name
                    );
                    let notification_type = "note_completed".to_string();
                    let path = Some(format!("/notes/{}", id));

                    if let Err(e) = create_notification(
                        &state.db,
                        user.wid,
                        recipient_id,
                        subject,
                        content,
                        notification_type,
                        path,
                        None,
                    )
                    .await
                    {
                        tracing::warn!(
                            "Failed to create completion notification for user {}: {:?}",
                            recipient_name,
                            e
                        );
                    }
                }
            }
        }
    }

    let db_conn = state.db.get().await.unwrap();
    let relationships = get_note_relationships(&**db_conn, id, user.wid).await?;
    let members = get_note_members(&**db_conn, id, user.wid).await?;
    let labels = get_note_labels(&**db_conn, id, user.wid).await?;

    Ok(Json(NoteResponse {
        id,
        wid: user.wid,
        title: row.get("title"),
        content: row.get("content"),
        content_json: row.get("content_json"),
        completed: row.get("completed"),
        note_type: row.get("note_type"),
        priority: row.get("priority"),
        start_date: row.get("start_date"),
        end_date: row.get("end_date"),
        note_order: row.get("note_order"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
        project_id: row.get("project_id"),
        relationships,
        members,
        labels,
    }))
}

#[utoipa::path(
    delete,
    path = "/{id}",
    tag = "Note",
    description = "Delete a note. Only owner, admin can delete.",
    params(("id" = Uuid, Path, description = "Note short unique identifier")),
    responses((status = 204, description = "Note deleted"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note not found"))
)]
async fn delete_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to delete note",
            ));
        }
    }
    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let current_note = tx
        .query_opt(
            "SELECT * FROM notes LEFT JOIN project_notes ON notes.id = project_notes.note_id WHERE notes.id = $1 AND notes.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check note existence: {e}");
            AppError::InternalServerError("Failed to check note existence")
        })?
        .ok_or(AppError::NotFound("Note not found"))?;

    tx.execute(
        "DELETE FROM note_user_assignments WHERE note_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM note_labels WHERE note_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM note_note_relations WHERE (note_id = $1 OR related_note_id = $1) AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM project_notes WHERE note_id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .ok();
    tx.execute(
        "DELETE FROM notes WHERE id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to delete note: {e}");
        AppError::InternalServerError("Failed to delete note")
    })?;

    let current_order = current_note.get_int("note_order").map_err(|e| {
        tracing::error!("Failed to get note order: {e}");
        AppError::InternalServerError("Failed to get note order")
    })?;

    tx.query(
        "UPDATE notes SET note_order = note_order - 1 WHERE wid = $1 AND note_order > $2",
        &[&user.wid, &current_order],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update note order: {e}");
        AppError::InternalServerError("Failed to update note order")
    })?;

    if let Some(project_id) = current_note.optional_uuid("project_id").map_err(|e| {
        tracing::error!("Failed to get project ID: {e}");
        AppError::InternalServerError("Failed to get project ID")
    })? {
        let project_lane_order = current_note.get_int("project_lane_order").map_err(|e| {
            tracing::error!("Failed to get project lane order: {e}");
            AppError::InternalServerError("Failed to get project lane order")
        })?;
        tx.query(
            "UPDATE project_notes SET project_lane_order = project_lane_order - 1 WHERE project_id = $1 AND wid = $2 AND project_lane_order > $3",
            &[&project_id, &user.wid, &project_lane_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update project note order: {e}");
            AppError::InternalServerError("Failed to update project note order")
        })?;
    }

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;
    Ok(axum::http::StatusCode::NO_CONTENT)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct AssignNoteRequest {
    pub user_id: Uuid,
}

#[utoipa::path(
    post,
    path = "/{id}/assign",
    tag = "Note",
    description = "Assign a user to a note. Only owner, admin can assign.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = AssignNoteRequest,
    responses((status = 200, description = "User assigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note or user not found"))
)]
async fn assign_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<AssignNoteRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to assign note",
            ));
        }
    }
    let exists = db
        .query_opt(
            "SELECT * FROM users LEFT JOIN user_roles ON users.id = user_roles.user_id WHERE users.id = $1 AND user_roles.wid = $2",
            &[&payload.user_id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check user: {e}");
            AppError::InternalServerError("Failed to check user")
        })?;

    if exists.is_none() {
        return Err(AppError::NotFound("User not found"));
    }
    db.execute(
        "INSERT INTO note_user_assignments (note_id, user_id, wid, assigned_at, assigned_by) VALUES ($1, $2, $3, NOW(), $4)",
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
    tag = "Note",
    description = "Unassign a user from a note. Only owner, admin can unassign.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = AssignNoteRequest,
    responses((status = 200, description = "User unassigned"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note or user not found"))
)]
async fn unassign_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<AssignNoteRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();
    let roles = user.roles.get(&user.wid);
    match roles {
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to unassign note",
            ));
        }
    }
    db.execute(
        "DELETE FROM note_user_assignments WHERE note_id = $1 AND user_id = $2 AND wid = $3",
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
pub struct AssignedUserResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub avatar: Option<String>,
    pub assigned_at: DateTime<Utc>,
    pub assigned_by: Uuid,
}

#[utoipa::path(
    get,
    path = "/{id}/assigned-users",
    tag = "Note",
    description = "List all users assigned to a note.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    responses((status = 200, body = [AssignedUserResponse], description = "List of assigned users"), (status = 404, description = "Note not found"))
)]
async fn list_assigned_users(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<Json<Vec<AssignedUserResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify note exists
    db.query_one(
        "SELECT id FROM notes WHERE id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .map_err(|_| AppError::NotFound("Note not found"))?;

    let rows = db
        .query(
            "SELECT u.id, u.name, u.email, u.avatar, nua.assigned_at, nua.assigned_by
             FROM note_user_assignments nua
             JOIN users u ON u.id = nua.user_id
             WHERE nua.note_id = $1 AND nua.wid = $2
             ORDER BY nua.assigned_at ASC",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list assigned users: {e}");
            AppError::InternalServerError("Failed to list assigned users")
        })?;

    let mut assigned_users = Vec::new();
    for row in rows {
        assigned_users.push(AssignedUserResponse {
            id: row.get("id"),
            name: row.get("name"),
            email: row.get("email"),
            avatar: row.get("avatar"),
            assigned_at: row.get("assigned_at"),
            assigned_by: row.get("assigned_by"),
        });
    }

    Ok(Json(assigned_users))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct LabelRequest {
    pub label_id: String,
}

#[utoipa::path(
    post,
    path = "/{id}/add_label",
    tag = "Note",
    description = "Add a label to a note. Only owner, admin can add.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note or label not found"))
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
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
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
        "INSERT INTO note_labels (note_id, label_id, wid) VALUES ($1, $2, $3)",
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
    tag = "Note",
    description = "Remove a label from a note. Only owner, admin can remove.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = LabelRequest,
    responses((status = 200, description = "Label removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note or label not found"))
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
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to remove label",
            ));
        }
    }
    db.execute(
        "DELETE FROM note_labels WHERE note_id = $1 AND label_id = $2 AND wid = $3",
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
    pub related_note_id: Uuid,
    pub relation_type: String,
}

#[utoipa::path(
    post,
    path = "/{id}/add_relation",
    tag = "Note",
    description = "Add a note relation (related, blocking, parent). Only owner, admin can add.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation added"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note not found"))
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
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to add relation",
            ));
        }
    }
    db.execute(
        "INSERT INTO note_note_relations (note_id, related_note_id, relation_type, wid) VALUES ($1, $2, $3, $4)",
        &[&id, &payload.related_note_id, &payload.relation_type, &user.wid],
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
    tag = "Note",
    description = "Remove a note relation. Only owner, admin can remove.",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = RelationRequest,
    responses((status = 200, description = "Relation removed"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note not found"))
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
        Some(roles) if roles.iter().any(|r| r == "owner" || r == "admin") => {}
        _ => {
            return Err(AppError::Forbidden(
                "Insufficient permissions to remove relation",
            ));
        }
    }
    db.execute(
        "DELETE FROM note_note_relations WHERE note_id = $1 AND related_note_id = $2 AND relation_type = $3 AND wid = $4",
        &[&id, &payload.related_note_id, &payload.relation_type, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to remove relation: {e}");
        AppError::InternalServerError("Failed to remove relation")
    })?;
    Ok(axum::http::StatusCode::OK)
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct NoteRelationResponse {
    pub id: Uuid,
    pub note_id: Uuid,
    pub related_note_id: Uuid,
    pub relation_type: String,
    pub created_at: DateTime<Utc>,
    pub related_note_title: String,
}

#[utoipa::path(
    get,
    path = "/{id}/relations",
    tag = "Note",
    description = "List all relations for a note (both outgoing and incoming).",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    responses((status = 200, body = [NoteRelationResponse], description = "List of note relations"), (status = 404, description = "Note not found"))
)]
async fn list_relations(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<Json<Vec<NoteRelationResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify note exists
    db.query_one(
        "SELECT id FROM notes WHERE id = $1 AND wid = $2",
        &[&id, &user.wid],
    )
    .await
    .map_err(|_| AppError::NotFound("Note not found"))?;

    // Get outgoing relations (where this note is the source)
    let outgoing_relations = db
        .query(
            "SELECT r.id, r.note_id, r.related_note_id, r.relation_type, r.created_at, n.title as related_note_title
             FROM note_note_relations r
             JOIN notes n ON n.id = r.related_note_id AND n.wid = r.wid
             WHERE r.note_id = $1 AND r.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get outgoing relations: {e}");
            AppError::InternalServerError("Failed to get relations")
        })?;

    // Get incoming relations (where this note is the target)
    let incoming_relations = db
        .query(
            "SELECT r.id, r.note_id, r.related_note_id, r.relation_type, r.created_at, n.title as related_note_title
             FROM note_note_relations r
             JOIN notes n ON n.id = r.note_id AND n.wid = r.wid
             WHERE r.related_note_id = $1 AND r.wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get incoming relations: {e}");
            AppError::InternalServerError("Failed to get relations")
        })?;

    let mut relations = Vec::new();

    // Add outgoing relations as-is
    for row in outgoing_relations {
        relations.push(NoteRelationResponse {
            id: row.get("id"),
            note_id: row.get("note_id"),
            related_note_id: row.get("related_note_id"),
            relation_type: row.get("relation_type"),
            created_at: row.get("created_at"),
            related_note_title: row.get("related_note_title"),
        });
    }

    // Add incoming relations with swapped note IDs for consistent API response
    for row in incoming_relations {
        relations.push(NoteRelationResponse {
            id: row.get("id"),
            note_id: row.get("related_note_id"), // Swap so current note is always note_id
            related_note_id: row.get("note_id"), // The other note becomes related_note_id
            relation_type: row.get("relation_type"),
            created_at: row.get("created_at"),
            related_note_title: row.get("related_note_title"),
        });
    }

    Ok(Json(relations))
}

async fn reorder_project_notes_after_removal(
    tx: &tokio_postgres::Transaction<'_>,
    _project_id: Uuid,
    project_lane_id: Uuid,
    removed_order: i32,
    wid: &Uuid,
) -> Result<(), AppError> {
    tx.execute(
        "UPDATE project_notes SET project_lane_order = project_lane_order - 1 WHERE project_lane_id = $1 AND wid = $2 AND project_lane_order > $3",
        &[&project_lane_id, wid, &removed_order],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to reorder project notes after removal: {e}");
        AppError::InternalServerError("Failed to reorder project notes")
    })?;
    Ok(())
}

async fn add_note_to_project(
    tx: &tokio_postgres::Transaction<'_>,
    note_id: Uuid,
    project_id: Uuid,
    wid: &Uuid,
    user_id: &Uuid,
) -> Result<(), AppError> {
    let project_lane_id = tx
        .query_one(
            "SELECT id FROM project_lanes WHERE project_id = $1 AND wid = $2 AND lane_order = 0",
            &[&project_id, wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get project lane: {e}");
            AppError::InternalServerError("Failed to get project lane")
        })?
        .get_uuid("id")
        .map_err(|e| {
            tracing::error!("Failed to get project lane ID: {e}");
            AppError::InternalServerError("Failed to get project lane ID")
        })?;

    tx.execute(
        "UPDATE project_notes SET project_lane_order = project_lane_order + 1 WHERE project_lane_id = $1 AND wid = $2",
        &[&project_lane_id, wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update project note order: {e}");
        AppError::InternalServerError("Failed to update project note order")
    })?;

    tx.execute(
        "INSERT INTO project_notes (wid, project_id, note_id, project_lane_id, project_lane_order, assigned_at, assigned_by) VALUES ($1, $2, $3, $4, 0, NOW(), $5)",
        &[wid, &project_id, &note_id, &project_lane_id, user_id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create project_note relation: {e}");
        AppError::InternalServerError("Failed to create project_note relation")
    })?;

    Ok(())
}

async fn remove_note_from_project(
    tx: &tokio_postgres::Transaction<'_>,
    note_id: Uuid,
    wid: &Uuid,
) -> Result<(), AppError> {
    let project_note = tx
        .query_opt(
            "SELECT project_id, project_lane_id, project_lane_order FROM project_notes WHERE note_id = $1 AND wid = $2",
            &[&note_id, wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get project note: {e}");
            AppError::InternalServerError("Failed to get project note")
        })?;

    if let Some(row) = project_note {
        let project_id: Uuid = row.get("project_id");
        let project_lane_id: Uuid = row.get("project_lane_id");
        let project_lane_order: i32 = row.get("project_lane_order");

        tx.execute(
            "DELETE FROM project_notes WHERE note_id = $1 AND wid = $2",
            &[&note_id, wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to remove project note: {e}");
            AppError::InternalServerError("Failed to remove project note")
        })?;

        reorder_project_notes_after_removal(
            tx,
            project_id,
            project_lane_id,
            project_lane_order,
            wid,
        )
        .await?;
    }

    Ok(())
}

async fn ensure_note_order(
    wid: &Uuid,
    tx: &tokio_postgres::Transaction<'_>,
) -> Result<(), AppError> {
    let rows = tx
        .query(
            "SELECT id, note_order FROM notes WHERE wid = $1 ORDER BY note_order ASC",
            &[wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to ensure note order: {e}");
            AppError::InternalServerError("Failed to ensure note order")
        })?;

    for (index, row) in rows.iter().enumerate() {
        let id: Uuid = row.get("id");
        let current_order = row.get_int("note_order").map_err(|e| {
            tracing::error!("Failed to get note order: {e}");
            AppError::InternalServerError("Failed to get note order")
        })?;
        if current_order != index as i32 {
            tx.execute(
                "UPDATE notes SET note_order = $1 WHERE id = $2 AND wid = $3",
                &[&(index as i32), &id, wid],
            )
            .await
            .map_err(|e| {
                tracing::error!("Failed to update note order: {e}");
                AppError::InternalServerError("Failed to update note order")
            })?;
        }
    }
    Ok(())
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct MoveNoteRequest {
    pub to_index: i32,
    pub from_index: i32,
}

async fn get_note_relationships<T>(
    db: &T,
    note_id: Uuid,
    wid: Uuid,
) -> Result<Vec<NoteRelationResponse>, AppError>
where
    T: tokio_postgres::GenericClient,
{
    // Get outgoing relations (where this note is the source)
    let outgoing_relations = db
        .query(
            "SELECT r.id, r.note_id, r.related_note_id, r.relation_type, r.created_at, n.title as related_note_title
             FROM note_note_relations r
             JOIN notes n ON n.id = r.related_note_id AND n.wid = r.wid
             WHERE r.note_id = $1 AND r.wid = $2",
            &[&note_id, &wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get outgoing relations: {e}");
            AppError::InternalServerError("Failed to get relations")
        })?;

    // Get incoming relations (where this note is the target)
    let incoming_relations = db
        .query(
            "SELECT r.id, r.note_id, r.related_note_id, r.relation_type, r.created_at, n.title as related_note_title
             FROM note_note_relations r
             JOIN notes n ON n.id = r.note_id AND n.wid = r.wid
             WHERE r.related_note_id = $1 AND r.wid = $2",
            &[&note_id, &wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get incoming relations: {e}");
            AppError::InternalServerError("Failed to get relations")
        })?;

    let mut relations = Vec::new();

    // Add outgoing relations as-is
    for row in outgoing_relations {
        relations.push(NoteRelationResponse {
            id: row.get("id"),
            note_id: row.get("note_id"),
            related_note_id: row.get("related_note_id"),
            relation_type: row.get("relation_type"),
            created_at: row.get("created_at"),
            related_note_title: row.get("related_note_title"),
        });
    }

    // Add incoming relations with swapped note IDs for consistent API response
    for row in incoming_relations {
        relations.push(NoteRelationResponse {
            id: row.get("id"),
            note_id: row.get("related_note_id"), // Swap so current note is always note_id
            related_note_id: row.get("note_id"), // The other note becomes related_note_id
            relation_type: row.get("relation_type"),
            created_at: row.get("created_at"),
            related_note_title: row.get("related_note_title"),
        });
    }

    Ok(relations)
}

async fn get_note_members<T>(
    db: &T,
    note_id: Uuid,
    wid: Uuid,
) -> Result<Vec<AssignedUserResponse>, AppError>
where
    T: tokio_postgres::GenericClient,
{
    let rows = db
        .query(
            "SELECT u.id, u.name, u.email, u.avatar, nua.assigned_at, nua.assigned_by
             FROM note_user_assignments nua
             JOIN users u ON u.id = nua.user_id
             WHERE nua.note_id = $1 AND nua.wid = $2
             ORDER BY nua.assigned_at ASC",
            &[&note_id, &wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list assigned users: {e}");
            AppError::InternalServerError("Failed to list assigned users")
        })?;

    let mut assigned_users = Vec::new();
    for row in rows {
        assigned_users.push(AssignedUserResponse {
            id: row.get("id"),
            name: row.get("name"),
            email: row.get("email"),
            avatar: row.get("avatar"),
            assigned_at: row.get("assigned_at"),
            assigned_by: row.get("assigned_by"),
        });
    }

    Ok(assigned_users)
}

async fn get_note_labels<T>(
    db: &T,
    note_id: Uuid,
    wid: Uuid,
) -> Result<Vec<LabelResponse>, AppError>
where
    T: tokio_postgres::GenericClient,
{
    let rows = db
        .query(
            "SELECT l.id, l.name, l.color, l.created_at, l.updated_at
             FROM note_labels nlr
             JOIN labels l ON l.id = nlr.label_id
             WHERE nlr.note_id = $1 AND nlr.wid = $2
             ORDER BY l.name ASC",
            &[&note_id, &wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to get note labels: {e}");
            AppError::InternalServerError("Failed to get note labels")
        })?;

    let mut labels = Vec::new();
    for row in rows {
        labels.push(LabelResponse {
            id: row.get("id"),
            name: row.get("name"),
            color: row.get("color"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        });
    }

    Ok(labels)
}

#[utoipa::path(
    post,
    path = "/{id}/move",
    tag = "Note",
    description = "Change note order",
    params(("id" = Uuid, Path, description = "Note unique identifier")),
    request_body = MoveNoteRequest,
    responses((status = 200, description = "Note moved"), (status = 403, description = "Insufficient permissions"), (status = 404, description = "Note, project, or lane not found"))
)]
async fn move_note(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<MoveNoteRequest>,
) -> Result<axum::http::StatusCode, AppError> {
    let mut db = state.db.get().await.unwrap();

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let current_note = tx
        .query_one(
            "SELECT * FROM notes WHERE id = $1 AND wid = $2",
            &[&id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check note existence: {e}");
            AppError::NotFound("Note not found")
        })?;

    let current_order = current_note.get_int("note_order").map_err(|e| {
        tracing::error!("Failed to get note order: {e}");
        AppError::InternalServerError("Failed to get note order")
    })?;
    let new_order = payload.to_index;

    if new_order == current_order {
        return Ok(axum::http::StatusCode::OK);
    }
    if new_order < 0 {
        return Err(AppError::BadRequest("Invalid note order index"));
    }
    if new_order > current_order {
        tx.query(
            "UPDATE notes SET note_order = note_order - 1 WHERE wid = $1 AND note_order > $2 AND note_order <= $3",
            &[&user.wid, &current_order, &new_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update note order: {e}");
            AppError::InternalServerError("Failed to update note order")
        })?;
    } else {
        tx.query(
            "UPDATE notes SET note_order = note_order + 1 WHERE wid = $1 AND note_order < $2 AND note_order >= $3",
            &[&user.wid, &current_order, &new_order],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update note order: {e}");
            AppError::InternalServerError("Failed to update note order")
        })?;
    }

    tx.execute(
        "UPDATE notes SET note_order = $1 WHERE id = $2 AND wid = $3",
        &[&new_order, &id, &user.wid],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to move note: {e}");
        AppError::InternalServerError("Failed to move note")
    })?;

    ensure_note_order(&user.wid, &tx).await?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    Ok(axum::http::StatusCode::OK)
}

#[utoipa::path(
    get,
    path = "/{id}/media",
    tag = "Note",
    params(("id" = Uuid, Path, description = "Note ID")),
    description = "List all media attachments for a note.",
    responses((status = 200, body = [NoteMediaResponse], description = "List of media attachments"))
)]
async fn list_note_media(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(note_id): Path<Uuid>,
) -> Result<Json<Vec<NoteMediaResponse>>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify note exists and user has access
    let _note = db
        .query_one(
            "SELECT id FROM notes WHERE id = $1 AND wid = $2",
            &[&note_id, &user.wid],
        )
        .await
        .map_err(|_| AppError::NotFound("Note not found"))?;

    let rows = db
        .query(
            "SELECT * FROM note_media WHERE note_id = $1 AND wid = $2 ORDER BY created_at ASC",
            &[&note_id, &user.wid],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to list note media: {e}");
            AppError::InternalServerError("Failed to list note media")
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

        media.push(NoteMediaResponse {
            id: row.get("id"),
            note_id: row.get("note_id"),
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
    tag = "Note",
    params(
        ("id" = Uuid, Path, description = "Note ID"),
        ("media_id" = Uuid, Path, description = "Media ID")
    ),
    description = "Delete a media attachment from a note.",
    responses(
        (status = 204, description = "Media deleted successfully"),
        (status = 404, description = "Note or media not found")
    )
)]
async fn delete_note_media(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path((note_id, media_id)): Path<(Uuid, Uuid)>,
) -> Result<axum::http::StatusCode, AppError> {
    let db = state.db.get().await.unwrap();

    // Get media record and verify access
    let media_row = db
        .query_one(
            "SELECT file_path FROM note_media WHERE id = $1 AND note_id = $2 AND wid = $3",
            &[&media_id, &note_id, &user.wid],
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
        "DELETE FROM note_media WHERE id = $1 AND note_id = $2 AND wid = $3",
        &[&media_id, &note_id, &user.wid],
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
    tag = "Note",
    params(("id" = Uuid, Path, description = "Note ID")),
    description = "Generate a signed URL for uploading media to a note.",
    request_body = GenerateSignedUploadRequest,
    responses(
        (status = 200, body = SignedUploadUrlResponse, description = "Signed upload URL generated"),
        (status = 404, description = "Note not found")
    )
)]
async fn generate_signed_upload_url(
    Extension(user): Extension<SessionUser>,
    State(state): State<SharedState>,
    Path(note_id): Path<Uuid>,
    Json(payload): Json<GenerateSignedUploadRequest>,
) -> Result<Json<SignedUploadUrlResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify note exists and user has access
    let _note = db
        .query_one(
            "SELECT id FROM notes WHERE id = $1 AND wid = $2",
            &[&note_id, &user.wid],
        )
        .await
        .map_err(|_| AppError::NotFound("Note not found"))?;

    // Generate unique filename to avoid conflicts
    let unique_id = Uuid::new_v4();
    let normalised_file_name = payload
        .file_name
        .replace(|c: char| !c.is_alphanumeric() && c != '.', "_");
    let unique_filename = format!("{unique_id}_{normalised_file_name}");
    let file_key = std::path::Path::new("workspaces")
        .join(user.wid.to_string())
        .join("notes")
        .join(note_id.to_string())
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
            "INSERT INTO note_media (note_id, wid, file_name, file_path, file_type, mime_type, file_size)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *",
            &[
                &note_id,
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
