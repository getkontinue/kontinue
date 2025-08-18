use serde::{Deserialize, Serialize};
use jsonwebtoken::{encode, decode, Header, Validation, EncodingKey, DecodingKey};
use uuid::Uuid;
use chrono::{Utc, Duration};

#[derive(Debug, Serialize, Deserialize)]
pub struct TokenClaims {
    pub sub: String,
    pub exp: usize,
    pub iat: usize,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EmailVerificationClaims {
    pub user_id: Uuid,
    pub email: String,
    pub wid: Uuid,
    pub verification_type: String,
    pub exp: usize,
    pub iat: usize,
}

pub fn generate_email_verification_token(
    user_id: Uuid,
    email: &str,
    wid: Uuid,
    secret: &str,
) -> Result<String, jsonwebtoken::errors::Error> {
    let now = Utc::now();
    let exp = (now + Duration::hours(24)).timestamp() as usize;
    let iat = now.timestamp() as usize;

    let claims = EmailVerificationClaims {
        user_id,
        email: email.to_string(),
        wid,
        verification_type: "email_verification".to_string(),
        exp,
        iat,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_ref()),
    )
}

pub fn verify_email_verification_token(
    token: &str,
    secret: &str,
) -> Result<EmailVerificationClaims, jsonwebtoken::errors::Error> {
    decode::<EmailVerificationClaims>(
        token,
        &DecodingKey::from_secret(secret.as_ref()),
        &Validation::default(),
    )
    .map(|data| data.claims)
}
