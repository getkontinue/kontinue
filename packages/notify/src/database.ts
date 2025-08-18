import { Pool } from "pg"

import type { NotifyConfig } from "./config.js"
import type { Notification, User } from "./types.js"

export class DatabaseManager {
  private pool: Pool

  constructor(config: NotifyConfig) {
    this.pool = new Pool({
      host: config.postgres.host,
      user: config.postgres.user,
      password: config.postgres.password,
      database: config.postgres.dbname,
      port: config.postgres.port,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    })

    this.pool.on("error", (err) => {
      console.error("Unexpected error on idle client", err)
    })
  }

  async getUnsentNotifications(limit: number): Promise<Notification[]> {
    const query = `
      SELECT
        id, wid, recipient_id, subject, content, notification_type,
        path, data, sent, sent_at, seen, created_at, updated_at,
        in_app, via_email, via_push, cta_text, cta_link
      FROM notifications
      WHERE sent = false
      ORDER BY created_at ASC
      LIMIT $1
    `

    const result = await this.pool.query(query, [limit])
    return result.rows.map((row) => ({
      ...row,
      data: row.data || undefined,
      path: row.path || undefined,
      sent_at: row.sent_at || undefined,
      cta_text: row.cta_text || undefined,
      cta_link: row.cta_link || undefined,
    }))
  }

  async getUserById(userId: string): Promise<User | null> {
    const query = `
      SELECT id, email, name, email_verified, email_verified_at
      FROM users
      WHERE id = $1
    `

    const result = await this.pool.query(query, [userId])
    const row = result.rows[0]
    if (!row) return null
    
    return {
      ...row,
      email_verified_at: row.email_verified_at || undefined,
    }
  }

  async markNotificationAsSent(notificationId: string): Promise<void> {
    const query = `
      UPDATE notifications
      SET sent = true, sent_at = NOW(), updated_at = NOW()
      WHERE id = $1
    `

    await this.pool.query(query, [notificationId])
  }

  async markNotificationsAsSent(notificationIds: string[]): Promise<void> {
    if (notificationIds.length === 0) return

    const query = `
      UPDATE notifications
      SET sent = true, sent_at = NOW(), updated_at = NOW()
      WHERE id = ANY($1)
    `

    await this.pool.query(query, [notificationIds])
  }

  async close(): Promise<void> {
    await this.pool.end()
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1")
      return true
    } catch (error) {
      console.error("Database ping failed:", error)
      return false
    }
  }

  async markUserEmailAsVerified(userId: string): Promise<void> {
    const query = `
      UPDATE users
      SET email_verified = true, email_verified_at = NOW()
      WHERE id = $1
    `
    
    await this.pool.query(query, [userId])
  }
}
