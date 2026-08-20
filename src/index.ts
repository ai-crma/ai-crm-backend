import express from "express";
import cors from "cors";
import { createServer } from "http";

import { config, validateConfig } from "./config";
import { createLogger } from "./config/logger";
import { connectDatabase, isDatabaseConnected } from "./config/database";
import { registerAgents } from "./agents";
import { initTelegramBot } from "./telegram";
import { initSocketIO } from "./sockets";
import { startScheduler } from "./services/scheduler";
import routes from "./routes";

const log = createLogger("APP");

process.on("unhandledRejection", (reason) => {
  log.error("Unhandled Promise Rejection", reason instanceof Error ? reason : new Error(String(reason)));
});

process.on("uncaughtException", (error) => {
  log.error("Uncaught Exception", error);
});

async function main(): Promise<void> {
  log.info("Starting Multi-Agent Backend...");

  const warnings = validateConfig();
  for (const w of warnings) {
    log.warn(w);
  }

  const app = express();
  const httpServer = createServer(app);

  app.use(cors({
    origin: [config.frontendUrl, "http://localhost:5173", "http://localhost:3000"],
    credentials: true,
  }));
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      database: isDatabaseConnected() ? "connected" : "disconnected",
      ai: config.ai.enabled,
      telegram: config.telegram.botToken ? "configured" : "not configured",
    });
  });

  await connectDatabase();

  registerAgents();

  initSocketIO(httpServer);

  initTelegramBot();

  startScheduler();

  app.use(routes);

  httpServer.listen(config.port, () => {
    log.info(`Server running on port ${config.port}`);
    log.info(`Environment: ${config.nodeEnv}`);
    log.info(`AI enabled: ${config.ai.enabled}`);
    log.info(`Telegram bot: ${config.telegram.botToken ? "configured" : "not configured"}`);
    log.info(`Database: ${isDatabaseConnected() ? "connected" : "disconnected"}`);
  });
}

main().catch((error) => {
  log.error("Failed to start server", error);
  process.exit(1);
});
