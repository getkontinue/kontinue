import type { NotifyConfig } from "./config.js"
import { DatabaseManager } from "./database.js"
import { EmailSender } from "./email-sender.js"
import { PushSender } from "./push-sender.js"
import type { Notification, User } from "./types.js"

export class NotifyWorker {
  private db: DatabaseManager
  private emailSender?: EmailSender
  private pushSender?: PushSender
  private config: NotifyConfig
  private isRunning = false
  private intervalId?: NodeJS.Timeout

  constructor(config: NotifyConfig) {
    this.config = config
    this.db = new DatabaseManager(config)

    if (config.email) {
      this.emailSender = new EmailSender(config)
    }

    if (config.push) {
      try {
        this.pushSender = new PushSender(config)
      } catch (error: any) {
        console.warn("Push notifications not available:", error.message)
      }
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn("Notify worker is already running")
      return
    }

    console.log("Starting notify worker...")

    // Test database connection
    const isConnected = await this.db.ping()
    if (!isConnected) {
      throw new Error("Failed to connect to database")
    }

    console.log("Database connection established")

    if (!this.emailSender && !this.pushSender) {
      console.warn("No notification senders configured. Worker will poll but not send notifications.")
    }

    this.isRunning = true
    this.scheduleNextPoll()

    console.log(`Notify worker started with ${this.config.notifications.pollIntervalMs}ms poll interval`)
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return
    }

    console.log("Stopping notify worker...")
    this.isRunning = false

    if (this.intervalId) {
      clearTimeout(this.intervalId)
      this.intervalId = undefined
    }

    await this.db.close()
    console.log("Notify worker stopped")
  }

  private scheduleNextPoll(): void {
    if (!this.isRunning) return

    this.intervalId = setTimeout(async () => {
      if (this.isRunning) {
        await this.processNotifications()
        this.scheduleNextPoll()
      }
    }, this.config.notifications.pollIntervalMs)
  }

  private async processNotifications(): Promise<void> {
    try {
      const notifications = await this.db.getUnsentNotifications(this.config.notifications.batchSize)

      if (notifications.length === 0) {
        if (this.config.dev) {
          console.log("No unsent notifications found")
        }
        return
      }

      console.log(`Processing ${notifications.length} unsent notifications`)

      // Group notifications by type for efficient sending
      const emailNotifications: Array<{ notification: Notification; user: User }> = []
      const pushNotifications: Array<{ notification: Notification; user: User }> = []

      // Fetch user data for all notifications
      for (const notification of notifications) {
        const user = await this.db.getUserById(notification.recipient_id)
        if (!user) {
          console.warn(`User not found for notification ${notification.id}, marking as sent`)
          await this.db.markNotificationAsSent(notification.id)
          continue
        }

        // Check if we should send email
        if (notification.via_email && this.shouldSendEmail(notification, user)) {
          emailNotifications.push({ notification, user })
        }
        
        // Check if we should send push
        if (notification.via_push && this.shouldSendPush(notification, user)) {
          pushNotifications.push({ notification, user })
        }
      }

      // Send email notifications
      const sentEmailIds: string[] = []
      if (this.emailSender && emailNotifications.length > 0) {
        try {
          const ids = await this.emailSender.sendBatchEmails(emailNotifications)
          sentEmailIds.push(...ids)
          console.log(`Sent ${ids.length} email notifications`)
        } catch (error) {
          console.error("Error sending email notifications:", error)
        }
      }

      // Send push notifications
      const sentPushIds: string[] = []
      if (this.pushSender && pushNotifications.length > 0) {
        try {
          const ids = await this.pushSender.sendBatchPushNotifications(pushNotifications)
          sentPushIds.push(...ids)
          console.log(`Sent ${ids.length} push notifications`)
        } catch (error) {
          console.error("Error sending push notifications:", error)
        }
      }

      // Mark successfully sent notifications as sent
      const allSentIds = [...new Set([...sentEmailIds, ...sentPushIds])]
      if (allSentIds.length > 0) {
        await this.db.markNotificationsAsSent(allSentIds)
        console.log(`Marked ${allSentIds.length} notifications as sent`)
      }

      // For notifications that don't require email/push (or when no senders are configured),
      // mark them as sent anyway to prevent infinite processing
      const unsentIds = notifications
        .filter((n) => !allSentIds.includes(n.id))
        .filter((n) => !n.via_email && !n.via_push)
        .map((n) => n.id)
      
      if (unsentIds.length > 0) {
        await this.db.markNotificationsAsSent(unsentIds)
        console.log(`Marked ${unsentIds.length} notifications as sent (no delivery required)`)
      }

    } catch (error) {
      console.error("Error processing notifications:", error)
    }
  }

  private shouldSendEmail(notification: Notification, user: User): boolean {
    if (!this.emailSender) return false

    // Always send email verification notifications regardless of user verification status
    if (notification.notification_type === "email_verification") {
      return true
    }

    // If email verification is required and user hasn't verified, don't send other emails
    if (this.config.emailVerification.required && !user.email_verified) {
      return false
    }
    
    // Send email for most notification types
    return ["assignment", "mention", "deadline", "comment"].includes(notification.notification_type)
  }

  private shouldSendPush(notification: Notification, user: User): boolean {
    if (!this.pushSender) return false
    
    // Don't send push notifications for email verification
    if (notification.notification_type === "email_verification") {
      return false
    }

    // If email verification is required and user hasn't verified, don't send push notifications
    if (this.config.emailVerification.required && !user.email_verified) {
      return false
    }
    
    // Send push for urgent notifications
    return ["assignment", "mention", "deadline"].includes(notification.notification_type)
  }
}
