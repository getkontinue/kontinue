#!/usr/bin/env node

import { loadConfig } from "./config.js"
import { NotifyWorker } from "./notify-worker.js"

async function main() {
  console.log("Kontinue Notify starting...")

  try {
    const config = loadConfig()

    if (config.dev) {
      console.log("Running in development mode")
    }

    const worker = new NotifyWorker(config)

    // Handle graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`Received ${signal}, shutting down gracefully...`)
      await worker.stop()
      process.exit(0)
    }

    process.on("SIGTERM", () => shutdown("SIGTERM"))
    process.on("SIGINT", () => shutdown("SIGINT"))

    // Handle uncaught errors
    process.on("uncaughtException", (error) => {
      console.error("Uncaught exception:", error)
      worker.stop().then(() => process.exit(1))
    })

    process.on("unhandledRejection", (reason, promise) => {
      console.error("Unhandled rejection at:", promise, "reason:", reason)
      worker.stop().then(() => process.exit(1))
    })

    await worker.start()

    console.log("Notify worker is running. Press Ctrl+C to stop.")
  } catch (error) {
    console.error("Failed to start notify worker:", error)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error("Fatal error:", error)
  process.exit(1)
})
