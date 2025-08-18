export interface Notification {
  id: string
  wid: string
  recipient_id: string
  subject: string
  content: string
  notification_type: string
  path?: string
  data?: Record<string, any>
  sent: boolean
  sent_at?: Date
  seen: boolean
  created_at: Date
  updated_at: Date
  // Delivery flags
  in_app: boolean
  via_email: boolean
  via_push: boolean
  // CTA fields for email verification and other actions
  cta_text?: string
  cta_link?: string
}

export interface User {
  id: string
  email: string
  name?: string
  email_verified: boolean
  email_verified_at?: Date
}
