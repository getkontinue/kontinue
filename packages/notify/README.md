# Kontinue Notify

A TypeScript-based notification processor that polls the PostgreSQL database for unsent notifications and delivers them via email and push notifications.

## Features

- **Email Notifications**: Sends HTML emails using React Email and SMTP
- **Push Notifications**: Framework ready for push notification delivery (implementation pending)
- **Database Polling**: Efficiently polls PostgreSQL for unsent notifications
- **Batch Processing**: Processes notifications in configurable batches
- **Configuration**: Supports both environment variables and `kontinue.json` configuration
- **Graceful Shutdown**: Handles SIGTERM/SIGINT for clean shutdowns
- **Error Handling**: Robust error handling with logging

## Installation

```bash
# Install dependencies
bun install

# Build the project
bun run build
```

## Configuration

The notify service supports the same configuration pattern as the Rust API:

1. **kontinue.json file** (optional) - checked in current working directory
2. **Environment variables** with `KONTINUE_` prefix

### Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Database
KONTINUE_POSTGRES_HOST=localhost
KONTINUE_POSTGRES_USER=kontinue
KONTINUE_POSTGRES_DBNAME=kontinue
KONTINUE_POSTGRES_PORT=5432

# Email (SMTP)
KONTINUE_EMAIL_HOST=smtp.gmail.com
KONTINUE_EMAIL_PORT=587
KONTINUE_EMAIL_SECURE=false
KONTINUE_EMAIL_USER=your_email@gmail.com
KONTINUE_EMAIL_PASSWORD=your_app_password
KONTINUE_EMAIL_FROM_EMAIL=noreply@kontinue.app

# Polling settings
KONTINUE_NOTIFICATIONS_POLL_INTERVAL_MS=5000
KONTINUE_NOTIFICATIONS_BATCH_SIZE=10
```

### kontinue.json Configuration

Alternatively, configure via `kontinue.json`:

```json
{
  "dev": true,
  "postgres": {
    "host": "localhost",
    "user": "kontinue",
    "dbname": "kontinue",
    "port": 5432
  },
  "email": {
    "host": "smtp.gmail.com",
    "port": 587,
    "secure": false,
    "user": "your_email@gmail.com",
    "password": "your_app_password",
    "fromEmail": "noreply@kontinue.app"
  },
  "notifications": {
    "pollIntervalMs": 5000,
    "batchSize": 10
  }
}
```

## Usage

### Development
```bash
bun run dev
```

### Production
```bash
bun run start
```

### Type Checking
```bash
bun run typecheck
```

## How It Works

1. **Polling**: The service polls the `notifications` table every `pollIntervalMs` milliseconds
2. **Batch Processing**: Fetches up to `batchSize` unsent notifications (`sent = false`)
3. **User Lookup**: Retrieves user information for each notification recipient
4. **Delivery Flags**: Respects notification delivery flags (`via_email`, `via_push`, `in_app`)
5. **Email Verification**: If email verification is required and user hasn't verified:
   - Only sends `email_verification` type notifications via email
   - Blocks other notification types until user verifies
6. **Delivery**: Sends notifications based on type and verification status:
   - **Email**: For `assignment`, `mention`, `deadline`, `comment`, `email_verification` types
   - **Push**: For `assignment`, `mention`, `deadline` types (when implemented)
7. **CTA Support**: Uses `cta_text` and `cta_link` for custom action buttons in emails
8. **Status Update**: Marks successfully sent notifications with `sent = true` and `sent_at = NOW()`

## Notification Types

The service handles different notification types:

- `assignment` - When a user is assigned to a note
- `mention` - When a user is mentioned in a note
- `deadline` - When a deadline is approaching
- `comment` - When someone comments on a note
- `email_verification` - Email verification notifications (created by API during registration)

## Email Verification Flow

**Note**: The notify service does NOT create email verification notifications. This is handled entirely by the API.

### API Responsibility (when user registers):
1. Create user record with `email_verified = false`
2. Generate JWT token using the shared JWT secret
3. Insert notification record with:
   - `notification_type = "email_verification"`
   - `via_email = true, via_push = false, in_app = false`
   - `cta_text = "Verify Email"`
   - `cta_link = "http://api-host/users/verify-email?token={jwt}"`

### Notify Service Responsibility:
1. Process the notification and send email with verification button
2. Respect email verification requirements for other notifications

### API Verification Endpoint:
- `GET /users/verify-email?token={jwt}` - Verifies token and marks user as verified

## Email Templates

Emails are generated using React Email with a clean, responsive template that includes:

- Subject and content from the notification
- User's name (if available)
- Optional action URL for deep linking back to the app
- Unsubscribe footer text

## Database Schema

The service expects the following PostgreSQL schema:

```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wid UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    content TEXT NOT NULL,
    notification_type TEXT NOT NULL,
    path TEXT,
    data JSONB,
    sent BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    seen BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Delivery flags
    in_app BOOLEAN NOT NULL DEFAULT TRUE,
    via_email BOOLEAN NOT NULL DEFAULT TRUE,
    via_push BOOLEAN NOT NULL DEFAULT TRUE,
    -- CTA fields for custom action buttons
    cta_text TEXT,
    cta_link TEXT
);

CREATE TABLE users (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL,
    name TEXT,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified_at TIMESTAMPTZ
);
```

## Error Handling

- Failed email sends are logged but don't stop processing of other notifications
- Database connection errors are handled with automatic retries
- Graceful shutdown ensures in-flight operations complete
- Missing users result in notifications being marked as sent to prevent reprocessing

## Future Enhancements

- **Push Notifications**: Complete implementation with Expo/Firebase
- **Notification Preferences**: Respect user preferences for notification types
- **Rate Limiting**: Add rate limiting for email/push providers
- **Metrics**: Add monitoring and metrics collection
- **Templates**: Support multiple email templates based on notification type