use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::Serialize;

#[derive(Debug)]
pub enum AppError {
    NotFound(&'static str),
    Forbidden(&'static str),
    Unauthorized(&'static str),
    InternalServerError(&'static str),
    BadRequest(&'static str),
}

#[derive(Serialize)]
struct AppErrorResponse {
    message: &'static str,
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match self {
            AppError::NotFound(message) => {
                (StatusCode::NOT_FOUND, Json(AppErrorResponse { message })).into_response()
            }
            AppError::Forbidden(message) => {
                (StatusCode::FORBIDDEN, Json(AppErrorResponse { message })).into_response()
            }
            AppError::Unauthorized(message) => {
                (StatusCode::UNAUTHORIZED, Json(AppErrorResponse { message })).into_response()
            }
            AppError::InternalServerError(message) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(AppErrorResponse { message }),
            )
                .into_response(),
            AppError::BadRequest(message) => {
                (StatusCode::BAD_REQUEST, Json(AppErrorResponse { message })).into_response()
            }
        }
    }
}
