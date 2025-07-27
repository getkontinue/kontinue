use axum::{Extension, Json, extract::State, middleware::from_fn_with_state};
use axum_client_ip::ClientIp;
use axum_extra::{TypedHeader, extract::CookieJar, headers::UserAgent};
use cookie::{Cookie, SameSite, time::Duration};

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::{
    SharedState,
    middlewares::{self, auth::OptWidSessionUser},
    utils::{errors::AppError, tokens::TokenClaims},
};

use crate::ext::row_ext::RowExt;

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .merge(
            OpenApiRouter::new()
                .routes(routes!(get_me))
                .routes(routes!(update_user))
                .routes(routes!(delete_user))
                .routes(routes!(signout_user))
                .route_layer(from_fn_with_state(state.clone(), middlewares::auth_opt_wid)),
        )
        .merge(
            OpenApiRouter::new()
                .routes(routes!(create_user))
                .routes(routes!(signin_user)),
        )
}

#[utoipa::path(
    post,
    path = "/signout",
    summary = "Sign out user",
    description = "Removes the current session and unsets the kontinue_token cookie.",
    responses(
        (status = 204, description = "User signed out")
    )
)]
async fn signout_user(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    jar: CookieJar,
) -> Result<(CookieJar, ()), AppError> {
    let db = state.db.get().await.unwrap();
    // Remove session for this user and token
    let kontinue_token = jar.get("kontinue_token");
    if let Some(token_cookie) = kontinue_token {
        db.execute(
            "DELETE FROM user_sessions WHERE user_id = $1 AND access_token = $2",
            &[&user.id, &token_cookie.value()],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to remove session: {e}");
            AppError::InternalServerError("Failed to remove session")
        })?;
    }
    // Unset the cookie
    let unset_cookie = Cookie::build(("kontinue_token", ""))
        .http_only(true)
        .path("/")
        .max_age(Duration::seconds(0))
        .same_site(SameSite::Lax)
        .build();
    let cjar = jar.add(unset_cookie);
    Ok((cjar, ()))
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserMeResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub current_workspace: Option<Uuid>,
}

#[utoipa::path(
    get,
    path = "/me",
    summary = "Get current user info",
    description = "Returns the currently authenticated user's basic information.",
    responses(
        (status = 200, description = "Current user info", body = UserMeResponse)
    )
)]
async fn get_me(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
) -> Json<UserMeResponse> {
    Json(UserMeResponse {
        id: user.id,
        name: user.name,
        email: user.email,
        current_workspace: user.wid,
    })
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserLoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserLoginResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub email_verified: bool,
    pub email_verified_at: Option<DateTime<Utc>>,
    pub current_workspace: Option<Uuid>,
    pub avatar: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub access_token: String,
}

#[utoipa::path(
    post,
    path = "/signin",
    summary = "Sign in user",
    description = "Authenticates a user and returns user info and access token.",
    request_body = UserLoginRequest,
    responses(
        (status = 200, description = "User signed in in", body = UserLoginResponse),
        (status = 401, description = "Invalid credentials")
    )
)]
async fn signin_user(
    State(state): State<SharedState>,
    user_agent: Option<TypedHeader<UserAgent>>,
    ClientIp(client_ip): ClientIp,
    jar: CookieJar,
    Json(payload): Json<UserLoginRequest>,
) -> Result<(CookieJar, Json<UserLoginResponse>), AppError> {
    let db = state.db.get().await.unwrap();
    let user_row = db
        .query_opt("SELECT * FROM users WHERE email = $1", &[&payload.email])
        .await
        .map_err(|e| {
            tracing::error!("Failed to query user: {e}");
            AppError::InternalServerError("Failed to query user")
        })?;
    let user_row = match user_row {
        Some(row) => row,
        None => return Err(AppError::Unauthorized("Invalid credentials")),
    };
    let hashed_password: String = user_row.get("password");

    bcrypt::verify(&payload.password, &hashed_password).map_err(|e| {
        tracing::error!("Invalid credentials: {e}");
        AppError::InternalServerError("Invalid credentials")
    })?;

    let user_id = user_row.get_uuid("id").map_err(|e| {
        tracing::error!("Failed to get user ID: {e}");
        AppError::InternalServerError("Failed to get user ID")
    })?;
    let jwt_secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());
    let now = Utc::now();
    let access_token = jsonwebtoken::encode(
        &jsonwebtoken::Header::new(jsonwebtoken::Algorithm::HS256),
        &TokenClaims {
            sub: user_id.to_string(),
            exp: (now + chrono::Duration::days(30)).timestamp() as usize,
            iat: now.timestamp() as usize,
        },
        &jsonwebtoken::EncodingKey::from_secret(jwt_secret.as_bytes()),
    )
    .map_err(|e| {
        tracing::error!("Failed to create access token: {e}");
        AppError::InternalServerError("Failed to create access token")
    })?;

    let user_agent = user_agent
        .map(|ua| ua.to_string())
        .unwrap_or_else(|| "Unknown".to_string());
    let client_ip = client_ip.to_string();

    // Create session
    db.execute(
        "INSERT INTO user_sessions (user_id, access_token, user_agent, ip_address) VALUES ($1, $2, $3, $4)",
        &[&user_id, &access_token, &user_agent, &client_ip],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create session: {e}");
        AppError::InternalServerError("Failed to create session")
    })?;

    let is_dev = state.settings.get_bool("dev").unwrap_or(false);
    let cjar = jar.add(
        Cookie::build(("kontinue_token", access_token.clone()))
            .http_only(true)
            .path("/")
            .secure(!is_dev)
            .same_site(SameSite::Lax)
            .max_age(Duration::days(30))
            .build(),
    );

    Ok((
        cjar,
        Json(UserLoginResponse {
            id: user_id,
            name: user_row.get("name"),
            email: user_row.get("email"),
            email_verified: user_row.get("email_verified"),
            email_verified_at: user_row.get("email_verified_at"),
            current_workspace: user_row.get("current_workspace"),
            avatar: user_row.get("avatar"),
            created_at: user_row.get("created_at"),
            updated_at: user_row.get("updated_at"),
            access_token,
        }),
    ))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserRegisterRequest {
    pub name: String,
    pub email: String,
    pub password: String,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserRegisterResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub email_verified: bool,
    pub email_verified_at: Option<DateTime<Utc>>,
    pub current_workspace: Option<Uuid>,
    pub avatar: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub access_token: String,
}

#[axum::debug_handler]
#[utoipa::path(
    post,
    path = "/register",
    summary = "Register a new user",
    description = "Creates a new user account and returns the user info and access token.",
    request_body = UserRegisterRequest,
    responses(
        (status = 200, description = "User registered", body = UserRegisterResponse)
    )
)]
async fn create_user(
    State(state): State<SharedState>,
    user_agent: Option<TypedHeader<UserAgent>>,
    ClientIp(client_ip): ClientIp,
    jar: CookieJar,
    Json(payload): Json<UserRegisterRequest>,
) -> Result<(CookieJar, Json<UserRegisterResponse>), AppError> {
    let mut db = state.db.get().await.unwrap();

    // existing email check
    let existing_user = db
        .query_one("SELECT id FROM users WHERE email = $1", &[&payload.email])
        .await
        .ok();

    if existing_user.is_some() {
        return Err(AppError::BadRequest("Email already exists"));
    }

    let hashed = match bcrypt::hash(payload.password, bcrypt::DEFAULT_COST) {
        Ok(hashed_password) => hashed_password,
        Err(_) => return Err(AppError::InternalServerError("Failed to hash password")),
    };

    let tx = db.transaction().await.map_err(|e| {
        tracing::error!("Failed to start transaction: {e}");
        AppError::InternalServerError("Failed to start transaction")
    })?;

    let created_user = tx
        .query_one(
            "INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING *",
            &[&payload.name, &payload.email, &hashed],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create user: {e}");
            AppError::InternalServerError("Failed to create user")
        })?;

    let inserted_id = created_user.get_uuid("id").map_err(|e| {
        tracing::error!("Failed to get inserted user ID: {e}");
        AppError::InternalServerError("Failed to get inserted user ID")
    })?;

    let jwt_secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());

    let now = Utc::now();
    let access_token = match jsonwebtoken::encode(
        &jsonwebtoken::Header::new(jsonwebtoken::Algorithm::HS256),
        &TokenClaims {
            sub: inserted_id.to_string(),
            exp: (now + chrono::Duration::days(30)).timestamp() as usize,
            iat: now.timestamp() as usize,
        },
        &jsonwebtoken::EncodingKey::from_secret(jwt_secret.as_bytes()),
    ) {
        Ok(token) => token,
        Err(e) => {
            tracing::error!("Failed to create access token: {e}");
            return Err(AppError::InternalServerError(
                "Failed to create access token",
            ));
        }
    };

    let user_agent = user_agent
        .map(|ua| ua.to_string())
        .unwrap_or_else(|| "Unknown".to_string());
    let client_ip = client_ip.to_string();

    let session = tx
        .query_one(
            "INSERT INTO user_sessions (user_id, access_token, user_agent, ip_address) VALUES ($1, $2, $3, $4) RETURNING session_id",
            &[&inserted_id, &access_token, &user_agent, &client_ip],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to create user session: {e}");
            AppError::InternalServerError("Failed to create user session")
        })?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    let is_dev = state.settings.get_bool("dev").unwrap_or(false);
    let cjar = jar.add(
        Cookie::build(("kontinue_token", access_token.clone()))
            .http_only(true)
            .path("/")
            .secure(!is_dev)
            .same_site(SameSite::Lax)
            .max_age(Duration::days(30))
            .build(),
    );

    Ok((
        cjar,
        Json(UserRegisterResponse {
            id: inserted_id,
            name: payload.name.clone(),
            email: payload.email.clone(),
            email_verified: false,
            email_verified_at: None,
            current_workspace: None,
            avatar: None,
            created_at: created_user.get::<&str, DateTime<Utc>>("created_at"),
            updated_at: created_user.get::<&str, DateTime<Utc>>("updated_at"),
            access_token,
        }),
    ))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserUpdateRequest {
    pub name: Option<String>,
    pub email: Option<String>,
    pub password: Option<String>,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserUpdateResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    put,
    path = "/{id}",
    params(
        ("id" = Uuid, Path, description = "The ID of the user to update")
    ),
    summary = "Update current user",
    description = "Updates the current user's information. Only the authenticated user can update their own data.",
    request_body = UserUpdateRequest,
    responses(
        (status = 200, description = "User updated", body = UserUpdateResponse)
    )
)]
async fn update_user(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
    Json(payload): Json<UserUpdateRequest>,
) -> Result<Json<UserUpdateResponse>, AppError> {
    if id != user.id {
        return Err(AppError::BadRequest("User ID mismatch"));
    }
    let db = state.db.get().await.unwrap();
    let mut sets = vec![];
    let mut params: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = vec![];
    let mut idx = 1;
    let mut hashed_password: Option<String> = None;
    if let Some(name) = &payload.name {
        sets.push(format!("name = ${idx}"));
        params.push(name);
        idx += 1;
    }
    if let Some(email) = &payload.email {
        sets.push(format!("email = ${idx}"));
        params.push(email);
        idx += 1;
    }
    if let Some(password) = &payload.password {
        let hashed = bcrypt::hash(password, bcrypt::DEFAULT_COST)
            .map_err(|_| AppError::InternalServerError("Failed to hash password"))?;
        hashed_password = Some(hashed);
        sets.push(format!("password = ${idx}"));
        idx += 1;
    }
    if sets.is_empty() {
        return Err(AppError::BadRequest("No fields to update"));
    }
    if let Some(ref hashed) = hashed_password {
        params.push(hashed);
    }
    let query = format!(
        "UPDATE users SET {} WHERE id = ${} RETURNING id, name, email, updated_at",
        sets.join(", "),
        idx
    );
    params.push(&user.id);
    let updated = db.query_one(&query, &params).await.map_err(|e| {
        tracing::error!("Failed to update user: {e}");
        AppError::InternalServerError("Failed to update user")
    })?;

    Ok(Json(UserUpdateResponse {
        id,
        name: updated.get("name"),
        email: updated.get("email"),
        updated_at: updated.get("updated_at"),
    }))
}

#[utoipa::path(
    delete,
    path = "/{id}",
    params(
        ("id" = Uuid, Path, description = "The ID of the user to delete")
    ),
    summary = "Delete current user",
    description = "Deletes the current user account. Only the authenticated user can delete their own account.",
    responses(
        (status = 204, description = "User deleted")
    )
)]
async fn delete_user(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    axum::extract::Path(id): axum::extract::Path<Uuid>,
) -> Result<(), AppError> {
    if id != user.id {
        return Err(AppError::BadRequest("User ID mismatch"));
    }
    let db = state.db.get().await.unwrap();
    db.execute("DELETE FROM users WHERE id = $1", &[&id])
        .await
        .map_err(|e| {
            tracing::error!("Failed to delete user: {e}");
            AppError::InternalServerError("Failed to delete user")
        })?;
    Ok(())
}
