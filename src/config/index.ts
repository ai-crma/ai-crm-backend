import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  mongodb: {
    uri: process.env.MONGODB_URI || "",
  },
  jwt: {
    secret: process.env.JWT_SECRET || "dev-secret-change-in-production",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || "",
    groupId: process.env.TELEGRAM_GROUP_ID || "",
  },
  adminTelegramIds: (process.env.ADMIN_TELEGRAM_IDS || "")
    .split(",")
    .filter(Boolean)
    .map((id) => parseInt(id.trim(), 10)),
  ai: {
    enabled: process.env.AI_ENABLED === "true",
    apiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.AI_MODEL || "openai/gpt-oss-20b",
    baseUrl: process.env.AI_BASE_URL || "https://api.openai.com/v1",
  },
  pdf: {
    maxSizeMb: parseInt(process.env.PDF_MAX_SIZE_MB || "10", 10),
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000", 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || "100", 10),
  },
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
};

export function validateConfig(): string[] {
  const warnings: string[] = [];
  if (!config.mongodb.uri) {
    warnings.push("MONGODB_URI is not set in .env — database features will not work");
  }
  if (!config.telegram.botToken) {
    warnings.push("TELEGRAM_BOT_TOKEN is not set in .env — Telegram bot is disabled");
  }
  if (!config.telegram.groupId) {
    warnings.push("TELEGRAM_GROUP_ID is not set in .env — Telegram group features disabled");
  }
  if (config.jwt.secret === "dev-secret-change-in-production") {
    warnings.push("JWT_SECRET is using default value — change it for production");
  }
  if (config.ai.enabled && config.ai.apiKey.includes("your_groq_api_key_here")) {
    warnings.push("AI is enabled but OPENAI_API_KEY is still placeholder — get a free key at https://console.groq.com");
  }
  return warnings;
}
