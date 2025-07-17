use axum::{
    extract::{Request, State},
    http::{HeaderMap, header::COOKIE},
    middleware::Next,
    response::Response,
};
use axum_extra::extract::CookieJar;
use std::collections::HashMap;

#[derive(Clone)]
pub struct SessionUser {
    pub id: i32,
    pub name: String,
    pub email: String,
    pub roles: HashMap<i32, Vec<String>>, // workspace_id -> roles
}

use crate::{
    SharedState,
    utils::{self, errors::AppError, tokens::TokenClaims},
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

async fn get_user(
    headers: &HeaderMap,
    jar: &CookieJar,
    state: &SharedState,
) -> Result<SessionUser, AppError> {
    let jwt_secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());

    let token = match jar.get("kontinue_token") {
        Some(cookie) => cookie.value().to_string(),
        None => return Err(AppError::Unauthorized("Unauthorized")),
    };

    let claims = get_claims(&token, &jwt_secret).ok_or(AppError::Unauthorized("Unauthorized"))?;
    let db = state
        .db
        .get()
        .await
        .map_err(|_| AppError::Unauthorized("Unauthorized"))?;
    let dbid = state
        .id_manager
        .decode(&claims.sub)
        .map_err(|_| AppError::Unauthorized("Unauthorized"))?;

    let row = db
        .query_one(
            "SELECT * FROM users LEFT JOIN user_sessions ON users.id = user_sessions.user_id WHERE users.id = $1 AND user_sessions.access_token = $2",
            &[&dbid, &token],
        )
        .await
        .map_err(|_| AppError::Unauthorized("Unauthorized"))?;

    db.query_one(
        "UPDATE users SET last_seen_at = NOW() WHERE id = $1",
        &[&dbid],
    )
    .await
    .map_err(|_| AppError::Unauthorized("Unauthorized"))?;

    // Query all roles for this user
    let role_rows = db
        .query(
            "SELECT wid, role FROM user_roles WHERE user_id = $1",
            &[&dbid],
        )
        .await
        .map_err(|_| AppError::Unauthorized("Unauthorized"))?;
    let mut roles: HashMap<i32, Vec<String>> = HashMap::new();
    for role_row in role_rows {
        let wid: i32 = role_row.get("wid");
        let role: String = role_row.get("role");
        roles.entry(wid).or_default().push(role);
    }

    let user = SessionUser {
        id: row.get("id"),
        name: row.get("name"),
        email: row.get("email"),
        roles,
    };
    Ok(user)
}

pub async fn auth(
    headers: HeaderMap,
    jar: CookieJar,
    State(state): State<SharedState>,
    mut request: Request,
    next: Next,
) -> Result<Response, AppError> {
    let user = get_user(&headers, &jar, &state).await?;
    request.extensions_mut().insert(user);

    let response = next.run(request).await;
    Ok(response)
}

pub async fn maybe_auth(
    headers: HeaderMap,
    jar: CookieJar,
    State(state): State<SharedState>,
    mut request: Request,
    next: Next,
) -> Result<Response, AppError> {
    let maybe_user = get_user(&headers, &jar, &state).await.ok();
    request.extensions_mut().insert(maybe_user);

    let response = next.run(request).await;
    Ok(response)
}
