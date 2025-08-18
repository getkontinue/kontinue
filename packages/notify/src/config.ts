import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import config from "config"

export interface NotifyConfig {
  postgres: {
    host: string
    user: string
    password?: string
    dbname: string
    port: number
  }
  notifications: {
    pollIntervalMs: number
    batchSize: number
  }
  emailVerification: {
    required: boolean
    jwtSecret: string
  }
  email?: {
    host: string
    port: number
    secure: boolean
    user: string
    password: string
    fromEmail: string
  }
  push?: {
    // Future push notification config
    provider: string
    apiKey: string
  }
  dev?: boolean
}

export function loadConfig(): NotifyConfig {
  // Try to load from kontinue.json first
  const kontinueJsonPath = join(process.cwd(), "kontinue.json")
  let fileConfig = {}

  if (existsSync(kontinueJsonPath)) {
    try {
      const fileContent = readFileSync(kontinueJsonPath, "utf-8")
      fileConfig = JSON.parse(fileContent)
    } catch (error) {
      console.warn("Failed to parse kontinue.json:", error)
    }
  }

  // Build config with same pattern as Rust version:
  // 1. kontinue.json file (optional)
  // 2. Environment variables with KONTINUE_ prefix
  const builder = config.util.cloneDeep(config)

  // Apply file config
  config.util.extendDeep(builder, fileConfig)

  // Environment variables override (config package handles KONTINUE_ prefix)
  const envConfig = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith("KONTINUE_")) {
      const configKey = key.replace("KONTINUE_", "").toLowerCase().replace(/_/g, ".")
      config.util.setPath(envConfig, configKey, value)
    }
  }
  config.util.extendDeep(builder, envConfig)

  return {
    postgres: {
      host: config.util.getPath(builder, "postgres.host") || "localhost",
      user: config.util.getPath(builder, "postgres.user") || "kontinue",
      password: config.util.getPath(builder, "postgres.password"),
      dbname: config.util.getPath(builder, "postgres.dbname") || "kontinue",
      port: parseInt(config.util.getPath(builder, "postgres.port") || "5432", 10),
    },
    notifications: {
      pollIntervalMs: parseInt(config.util.getPath(builder, "notifications.pollIntervalMs") || "5000", 10),
      batchSize: parseInt(config.util.getPath(builder, "notifications.batchSize") || "10", 10),
    },
    emailVerification: {
      required: config.util.getPath(builder, "emailVerification.required") === "true" || config.util.getPath(builder, "emailVerification.required") === true,
      jwtSecret: config.util.getPath(builder, "emailVerification.jwtSecret") || "default_jwt_secret_change_me",
    },
    email: config.util.getPath(builder, "email.host")
      ? {
          host: config.util.getPath(builder, "email.host"),
          port: parseInt(config.util.getPath(builder, "email.port") || "587", 10),
          secure:
            config.util.getPath(builder, "email.secure") === "true" ||
            config.util.getPath(builder, "email.secure") === true,
          user: config.util.getPath(builder, "email.user"),
          password: config.util.getPath(builder, "email.password"),
          fromEmail: config.util.getPath(builder, "email.fromEmail") || "noreply@kontinue.app",
        }
      : undefined,
    push: config.util.getPath(builder, "push.apiKey")
      ? {
          provider: config.util.getPath(builder, "push.provider") || "expo",
          apiKey: config.util.getPath(builder, "push.apiKey"),
        }
      : undefined,
    dev: config.util.getPath(builder, "dev") === true || config.util.getPath(builder, "dev") === "true",
  }
}
