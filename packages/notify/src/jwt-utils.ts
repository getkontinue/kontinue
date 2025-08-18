import jwt from "jsonwebtoken"

export interface EmailVerificationPayload {
  userId: string
  email: string
  wid: string
  type: "email_verification"
}

export function generateEmailVerificationToken(
  payload: EmailVerificationPayload,
  secret: string,
  expiresIn: string = "24h"
): string {
  return jwt.sign(payload, secret, { expiresIn })
}

export function verifyEmailVerificationToken(
  token: string,
  secret: string
): EmailVerificationPayload | null {
  try {
    const decoded = jwt.verify(token, secret) as EmailVerificationPayload
    if (decoded.type !== "email_verification") {
      return null
    }
    return decoded
  } catch (error) {
    console.error("Failed to verify email verification token:", error)
    return null
  }
}