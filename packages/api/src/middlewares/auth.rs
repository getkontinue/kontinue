use axum::{
    extract::{Request, State},
    middleware::Next,
    response::Response,
    http::HeaderMap,
};
use std::collections::HashMap;
use uuid::Uuid;

#[derive(Clone)]
pub struct OptWidSessionUser {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub roles: HashMap<Uuid, Vec<String>>, // workspace_id -> roles
    pub wid: Option<Uuid>,
}

#[derive(Clone)]
pub struct SessionUser {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub roles: HashMap<Uuid, Vec<String>>, // workspace_id -> roles
    pub wid: Uuid,
}

use crate::{
    SharedState,
    row_ext::RowExt,
    utils::{errors::AppError, tokens::TokenClaims},
};

fn get_claims(token: &str, secret: &str) -> Option<TokenClaims> {
    jsonwebtoken::decode::<TokenClaims>(
        token,
        &jsonwebtoken::DecodingKey::from_secret(secret.as_bytes()),
        &jsonwebtoken::Validation::default(),
    )
    .ok()
    .map(|data| data.claims)
}

async fn get_user(headers: &HeaderMap, state: &SharedState) -> Result<OptWidSessionUser, AppError> {
    let jwt_secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());

    let authorization_header = headers
        .get("authorization")
        .and_then(|h| h.to_str().ok())
        .ok_or(AppError::Unauthorized("Unauthorized"))?;

    let token = if authorization_header.starts_with("Bearer ") {
        authorization_header.trim_start_matches("Bearer ").to_string()
    } else {
        return Err(AppError::Unauthorized("Unauthorized"));
    };

    let claims = get_claims(&token, &jwt_secret).ok_or(AppError::Unauthorized("Unauthorized"))?;

    let mut db = state
        .db
        .get()
        .await
        .map_err(|_| AppError::Unauthorized("Unauthorized"))?;

    let id = Uuid::parse_str(&claims.sub).map_err(|e| {
        tracing::error!("Failed to parse user ID: {e}");
        AppError::Unauthorized("Unauthorized")
    })?;

    let tx = db
        .transaction()
        .await
        .map_err(|_| AppError::InternalServerError("Failed to start transaction"))?;

    let row = tx
        .query_one(
            "SELECT * FROM users LEFT JOIN user_sessions ON users.id = user_sessions.user_id WHERE users.id = $1 AND user_sessions.access_token = $2",
            &[&id, &token],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to query user: {e}");
            AppError::Unauthorized("Unauthorized")
        })?;

    let session_id = row.get_uuid("session_id").map_err(|e| {
        tracing::error!("Failed to get session ID: {e}");
        AppError::Unauthorized("Unauthorized")
    })?;
    tx.query(
        "UPDATE user_sessions SET last_seen_at = NOW() WHERE session_id = $1",
        &[&session_id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update last seen at: {e}");
        AppError::Unauthorized("Unauthorized")
    })?;

    // Query all roles for this user
    let role_rows = tx
        .query(
            "SELECT wid, role FROM user_roles WHERE user_id = $1",
            &[&id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to query user roles: {e}");
            AppError::Unauthorized("Unauthorized")
        })?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    let mut roles: HashMap<Uuid, Vec<String>> = HashMap::new();
    for role_row in role_rows {
        let wid = role_row.get_uuid("wid");
        if wid.is_ok() {
            let role: String = role_row.get("role");
            roles.entry(wid.unwrap()).or_default().push(role);
        }
    }

    let wid = row.optional_uuid("current_workspace").map_err(|_| {
        tracing::error!("Failed to get current workspace ID");
        AppError::Unauthorized("Unauthorized")
    })?;

    let user = OptWidSessionUser {
        id: row.get("id"),
        name: row.get("name"),
        email: row.get("email"),
        roles,
        wid,
    };
    Ok(user)
}

pub async fn auth(
    State(state): State<SharedState>,
    mut request: Request,
    next: Next,
) -> Result<Response, AppError> {
    let headers = request.headers();
    let user = get_user(headers, &state).await?;

    if user.wid.is_none() {
        return Err(AppError::Unauthorized("No workspace selected"));
    }

    let session_user = SessionUser {
        id: user.id,
        name: user.name,
        email: user.email,
        roles: user.roles,
        wid: user.wid.unwrap(),
    };

    request.extensions_mut().insert(session_user);

    let response = next.run(request).await;
    Ok(response)
}

pub async fn auth_opt_wid(
    State(state): State<SharedState>,
    mut request: Request,
    next: Next,
) -> Result<Response, AppError> {
    let headers = request.headers();
    let user = get_user(headers, &state).await?;
    request.extensions_mut().insert(user);

    let response = next.run(request).await;
    Ok(response)
}

pub async fn maybe_auth(
    State(state): State<SharedState>,
    mut request: Request,
    next: Next,
) -> Result<Response, AppError> {
    let headers = request.headers();
    let maybe_user = get_user(headers, &state).await.ok();
    request.extensions_mut().insert(maybe_user);

    let response = next.run(request).await;
    Ok(response)
}
