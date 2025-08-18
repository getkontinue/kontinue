import { render } from "@react-email/components"
import nodemailer from "nodemailer"

import type { NotifyConfig } from "./config.js"
import { NotificationEmail } from "./emails/NotificationEmail.js"
import type { Notification, User } from "./types.js"

export class EmailSender {
  private transporter: nodemailer.Transporter
  private fromEmail: string

  constructor(config: NotifyConfig) {
    if (!config.email) {
      throw new Error("Email configuration is required")
    }

    this.transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
    })
    this.fromEmail = config.email.fromEmail
  }

  async sendNotificationEmail(notification: Notification, user: User): Promise<void> {
    try {
      const actionUrl = notification.path ? `https://app.kontinue.app${notification.path}` : undefined

      const emailHtml = await render(
        NotificationEmail({
          subject: notification.subject,
          content: notification.content,
          userName: user.name,
          actionUrl,
          ctaText: notification.cta_text,
          ctaLink: notification.cta_link,
        }),
      )

      await this.transporter.sendMail({
        from: this.fromEmail,
        to: user.email,
        subject: notification.subject,
        html: emailHtml,
      })

      console.log(`Email sent successfully to ${user.email} for notification ${notification.id}`)
    } catch (error) {
      console.error(`Failed to send email for notification ${notification.id}:`, error)
      throw error
    }
  }
}
