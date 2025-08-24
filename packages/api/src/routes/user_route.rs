use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    middleware::from_fn_with_state,
};
use axum_client_ip::ClientIp;
use axum_extra::{TypedHeader, extract::CookieJar, headers::UserAgent};
use cookie::{Cookie, SameSite, time::Duration};

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use uuid::Uuid;

use crate::{
    middlewares::{self, auth::OptWidSessionUser},
    state::SharedState,
    utils::{
        errors::AppError,
        tokens::{TokenClaims, generate_email_verification_token, verify_email_verification_token},
    },
};

use crate::ext::row_ext::RowExt;

pub fn get_routes(state: &SharedState) -> OpenApiRouter<SharedState> {
    OpenApiRouter::new()
        .merge(
            OpenApiRouter::new()
                .routes(routes!(get_me))
                .routes(routes!(update_user))
                .routes(routes!(update_email))
                .routes(routes!(update_password))
                .routes(routes!(update_avatar))
                .routes(routes!(generate_avatar_signed_upload_url))
                .routes(routes!(finish_avatar_upload))
                .routes(routes!(delete_user))
                .routes(routes!(signout_user))
                .route_layer(from_fn_with_state(state.clone(), middlewares::auth_opt_wid)),
        )
        .merge(
            OpenApiRouter::new()
                .routes(routes!(create_user))
                .routes(routes!(signin_user))
                .routes(routes!(verify_email)),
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

    // Create a personal workspace for the user
    let workspace_id = uuid::Uuid::new_v4();
    let workspace_name = format!("{}'s Workspace", payload.name);

    tx.execute(
        "INSERT INTO workspaces (id, name) VALUES ($1, $2)",
        &[&workspace_id, &workspace_name],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create workspace: {e}");
        AppError::InternalServerError("Failed to create workspace")
    })?;

    // Set user as owner of the workspace
    tx.execute(
        "INSERT INTO user_roles (user_id, wid, role) VALUES ($1, $2, $3)",
        &[&inserted_id, &workspace_id, &"owner"],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create user role: {e}");
        AppError::InternalServerError("Failed to create user role")
    })?;

    // Update user's current_workspace
    tx.execute(
        "UPDATE users SET current_workspace = $1 WHERE id = $2",
        &[&workspace_id, &inserted_id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update user workspace: {e}");
        AppError::InternalServerError("Failed to update user workspace")
    })?;

    // Create email verification notification
    let api_base_url = state
        .settings
        .get_string("api.base_url")
        .unwrap_or_else(|_| "http://localhost:3000".to_string());

    // Generate JWT token for email verification
    let verification_token =
        generate_email_verification_token(inserted_id, &payload.email, workspace_id, &jwt_secret)
            .map_err(|e| {
            tracing::error!("Failed to generate verification token: {e}");
            AppError::InternalServerError("Failed to generate verification token")
        })?;

    let verification_link = format!(
        "{}/users/verify-email?token={}",
        api_base_url, verification_token
    );

    // Create notification with verification link
    tx.execute(
        "INSERT INTO notifications (
            wid, recipient_id, subject, content, notification_type,
            in_app, via_email, via_push, cta_text, cta_link
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        &[
            &workspace_id,
            &inserted_id,
            &"Verify your email address",
            &"Please verify your email address to continue using Kontinue. Click the button below to verify your email.",
            &"email_verification",
            &false, // in_app - don't show in app
            &true,  // via_email - only send via email
            &false, // via_push - don't send push
            &"Verify Email",
            &verification_link,
        ],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to create email verification notification: {e}");
        AppError::InternalServerError("Failed to create notification")
    })?;

    tx.commit().await.map_err(|e| {
        tracing::error!("Failed to commit transaction: {e}");
        AppError::InternalServerError("Failed to commit transaction")
    })?;

    tracing::info!(
        "User registered and email verification notification created for {} ({})",
        inserted_id,
        payload.email
    );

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
            current_workspace: Some(workspace_id),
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

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserEmailUpdateRequest {
    pub email: String,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserEmailUpdateResponse {
    pub id: Uuid,
    pub email: String,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    patch,
    path = "/email",
    summary = "Update user email",
    description = "Updates the current user's email address.",
    request_body = UserEmailUpdateRequest,
    responses(
        (status = 200, description = "Email updated", body = UserEmailUpdateResponse)
    )
)]
async fn update_email(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<UserEmailUpdateRequest>,
) -> Result<Json<UserEmailUpdateResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Check if email already exists
    let existing_user = db
        .query_opt(
            "SELECT id FROM users WHERE email = $1 AND id != $2",
            &[&payload.email, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to check existing email: {e}");
            AppError::InternalServerError("Failed to check existing email")
        })?;

    if existing_user.is_some() {
        return Err(AppError::BadRequest("Email already exists"));
    }

    let updated = db
        .query_one(
            "UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email, updated_at",
            &[&payload.email, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update email: {e}");
            AppError::InternalServerError("Failed to update email")
        })?;

    Ok(Json(UserEmailUpdateResponse {
        id: user.id,
        email: updated.get("email"),
        updated_at: updated.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserPasswordUpdateRequest {
    pub current_password: String,
    pub new_password: String,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserPasswordUpdateResponse {
    pub id: Uuid,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    patch,
    path = "/password",
    summary = "Update user password",
    description = "Updates the current user's password after verifying the current password.",
    request_body = UserPasswordUpdateRequest,
    responses(
        (status = 200, description = "Password updated", body = UserPasswordUpdateResponse)
    )
)]
async fn update_password(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<UserPasswordUpdateRequest>,
) -> Result<Json<UserPasswordUpdateResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Verify current password
    let user_row = db
        .query_one("SELECT password FROM users WHERE id = $1", &[&user.id])
        .await
        .map_err(|e| {
            tracing::error!("Failed to get user password: {e}");
            AppError::InternalServerError("Failed to get user password")
        })?;

    let current_hashed_password: String = user_row.get("password");
    bcrypt::verify(&payload.current_password, &current_hashed_password).map_err(|e| {
        tracing::error!("Invalid current password: {e}");
        AppError::BadRequest("Invalid current password")
    })?;

    // Hash new password
    let new_hashed_password = bcrypt::hash(&payload.new_password, bcrypt::DEFAULT_COST)
        .map_err(|_| AppError::InternalServerError("Failed to hash password"))?;

    let updated = db
        .query_one(
            "UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2 RETURNING id, updated_at",
            &[&new_hashed_password, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update password: {e}");
            AppError::InternalServerError("Failed to update password")
        })?;

    Ok(Json(UserPasswordUpdateResponse {
        id: user.id,
        updated_at: updated.get("updated_at"),
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct UserAvatarUpdateRequest {
    pub avatar: Option<String>,
}

#[derive(utoipa::ToSchema, Deserialize, Serialize)]
pub struct UserAvatarUpdateResponse {
    pub id: Uuid,
    pub avatar: Option<String>,
    pub updated_at: DateTime<Utc>,
}

#[utoipa::path(
    patch,
    path = "/avatar",
    summary = "Update user avatar",
    description = "Updates the current user's avatar URL.",
    request_body = UserAvatarUpdateRequest,
    responses(
        (status = 200, description = "Avatar updated", body = UserAvatarUpdateResponse)
    )
)]
async fn update_avatar(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<UserAvatarUpdateRequest>,
) -> Result<Json<UserAvatarUpdateResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    let updated = db
        .query_one(
            "UPDATE users SET avatar = $1, updated_at = NOW() WHERE id = $2 RETURNING id, avatar, updated_at",
            &[&payload.avatar, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update avatar: {e}");
            AppError::InternalServerError("Failed to update avatar")
        })?;

    Ok(Json(UserAvatarUpdateResponse {
        id: user.id,
        avatar: updated.get("avatar"),
        updated_at: updated.get("updated_at"),
    }))
}

#[derive(Deserialize)]
struct VerifyEmailQuery {
    token: String,
}

#[derive(Serialize, utoipa::ToSchema)]
struct VerifyEmailResponse {
    message: String,
    success: bool,
}

#[utoipa::path(
    get,
    path = "/verify-email",
    summary = "Verify email address",
    description = "Verifies a user's email address using a JWT token sent via email.",
    params(
        ("token" = String, Query, description = "JWT verification token")
    ),
    responses(
        (status = 200, description = "Email verified successfully", body = VerifyEmailResponse),
        (status = 400, description = "Invalid or expired token"),
        (status = 404, description = "User not found"),
        (status = 500, description = "Internal server error")
    )
)]
async fn verify_email(
    State(state): State<SharedState>,
    Query(params): Query<VerifyEmailQuery>,
) -> Result<Json<VerifyEmailResponse>, AppError> {
    let jwt_secret = state
        .settings
        .get_string("jwt.secret")
        .unwrap_or_else(|_| "secret".to_string());

    // Verify the JWT token
    let claims = verify_email_verification_token(&params.token, &jwt_secret).map_err(|e| {
        tracing::error!("Failed to verify email verification token: {e}");
        AppError::BadRequest("Invalid or expired verification token")
    })?;

    let db = state.db.get().await.map_err(|e| {
        tracing::error!("Failed to get database connection: {e}");
        AppError::InternalServerError("Database connection failed")
    })?;

    // Check if user exists and get current verification status
    let user = db
        .query_opt(
            "SELECT id, email, email_verified FROM users WHERE id = $1",
            &[&claims.user_id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to fetch user: {e}");
            AppError::InternalServerError("Failed to fetch user")
        })?;

    let user = user.ok_or_else(|| AppError::NotFound("User not found"))?;

    let is_verified: bool = user.get("email_verified");

    if is_verified {
        return Ok(Json(VerifyEmailResponse {
            message: "Email already verified".to_string(),
            success: true,
        }));
    }

    // Mark user's email as verified
    db.execute(
        "UPDATE users SET email_verified = true, email_verified_at = NOW(), updated_at = NOW() WHERE id = $1",
        &[&claims.user_id],
    )
    .await
    .map_err(|e| {
        tracing::error!("Failed to update user verification status: {e}");
        AppError::InternalServerError("Failed to update verification status")
    })?;

    tracing::info!(
        "Email verified for user {} ({})",
        claims.user_id,
        claims.email
    );

    Ok(Json(VerifyEmailResponse {
        message: "Email verified successfully".to_string(),
        success: true,
    }))
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct GenerateAvatarSignedUploadRequest {
    pub file_name: String,
    pub file_type: String,
    pub file_size: i64,
}

#[derive(utoipa::ToSchema, Serialize, Deserialize)]
pub struct SignedUploadUrlResponse {
    pub media_id: Uuid,
    pub upload_url: String,
    pub method: String,
    pub headers: HashMap<String, String>,
}

#[utoipa::path(
    post,
    path = "/avatar/signed-upload",
    summary = "Generate signed URL for avatar upload",
    description = "Generate a signed URL for uploading user avatar image.",
    request_body = GenerateAvatarSignedUploadRequest,
    responses(
        (status = 200, body = SignedUploadUrlResponse, description = "Signed upload URL generated"),
        (status = 400, description = "Invalid request")
    )
)]
async fn generate_avatar_signed_upload_url(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Json(payload): Json<GenerateAvatarSignedUploadRequest>,
) -> Result<Json<SignedUploadUrlResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Only allow image files for avatars
    if !payload.file_type.starts_with("image/") {
        return Err(AppError::BadRequest(
            "Only image files are allowed for avatars",
        ));
    }

    // Generate unique filename to avoid conflicts
    let unique_id = Uuid::new_v4();
    let normalised_file_name = payload
        .file_name
        .replace(|c: char| !c.is_alphanumeric() && c != '.', "_");
    let unique_filename = format!("{unique_id}_{normalised_file_name}");
    let file_key = std::path::Path::new("users")
        .join(user.id.to_string())
        .join("avatars")
        .join(unique_filename);

    // Create media record for the avatar in the database using a simple table
    let row = db
        .query_one(
            "INSERT INTO user_avatars
               (id, user_id, file_name, file_type, file_size, file_path, status, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, 'uploading', NOW(), NOW())
               RETURNING id",
            &[
                &unique_id,
                &user.id,
                &normalised_file_name,
                &payload.file_type,
                &payload.file_size,
                &file_key.to_string_lossy().to_string(),
            ],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to save avatar record: {}", e);
            AppError::InternalServerError("Failed to save avatar record")
        })?;

    // Generate signed upload URL using storage driver
    let signed_url = state
        .storage
        .generate_signed_upload_url(
            &std::path::PathBuf::from(&file_key),
            &payload.file_type,
            &state.settings,
        )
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

#[utoipa::path(
    post,
    path = "/avatar/finish/{id}",
    summary = "Finish avatar upload",
    description = "Mark avatar upload as complete and update user profile.",
    params(("id" = Uuid, Path, description = "Media ID")),
    responses(
        (status = 200, body = UserAvatarUpdateResponse, description = "Avatar upload completed"),
        (status = 404, description = "Media not found")
    )
)]
async fn finish_avatar_upload(
    Extension(user): Extension<OptWidSessionUser>,
    State(state): State<SharedState>,
    Path(id): Path<Uuid>,
) -> Result<Json<UserAvatarUpdateResponse>, AppError> {
    let db = state.db.get().await.unwrap();

    // Get the uploaded avatar record
    let row = db
        .query_one(
            "UPDATE user_avatars SET status = 'completed' WHERE id = $1 AND user_id = $2 RETURNING file_path",
            &[&id, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update avatar status: {:?}", e);
            AppError::NotFound("Avatar upload not found")
        })?;

    let file_path: String = row.get("file_path");
    let avatar_url = format!("/uploads/download/{}", file_path);

    // Update user's avatar URL
    let updated = db
        .query_one(
            "UPDATE users SET avatar = $1, updated_at = NOW() WHERE id = $2 RETURNING id, avatar, updated_at",
            &[&avatar_url, &user.id],
        )
        .await
        .map_err(|e| {
            tracing::error!("Failed to update user avatar: {e}");
            AppError::InternalServerError("Failed to update user avatar")
        })?;

    Ok(Json(UserAvatarUpdateResponse {
        id: user.id,
        avatar: updated.get("avatar"),
        updated_at: updated.get("updated_at"),
    }))
}
