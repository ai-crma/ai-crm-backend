import mongoose from "mongoose";
import { config } from "./index";
import { createLogger } from "./logger";

const log = createLogger("DB");

let dbConnected = false;

export function isDatabaseConnected(): boolean {
  return dbConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<void> {
  mongoose.connection.on("error", (err) => {
    log.error("MongoDB connection error", err);
    dbConnected = false;
  });

  mongoose.connection.on("disconnected", () => {
    log.warn("MongoDB disconnected");
    dbConnected = false;
  });

  mongoose.connection.on("connected", () => {
    dbConnected = true;
  });

  if (!config.mongodb.uri) {
    log.error("MONGODB_URI is not set — database features will not work");
    return;
  }

  try {
    await mongoose.connect(config.mongodb.uri, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });
    dbConnected = true;
    log.info("MongoDB connected successfully");
  } catch (error) {
    dbConnected = false;
    log.error("MongoDB connection failed — server will continue without database", error);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  dbConnected = false;
  log.info("MongoDB disconnected");
}
