/**
 * Development-only seed script.
 * Creates a test account if it doesn't already exist.
 *
 * Usage: npx ts-node scripts/seed.ts
 *
 * This script:
 * - Connects to MongoDB using MONGODB_URI from .env
 * - Creates the test user only if not already present
 * - Hashes the password using bcrypt (12 rounds)
 * - Exits cleanly
 */

import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const TEST_EMAIL = "xoji@gmail.com";
const TEST_PASSWORD = "xoji123";
const TEST_ROLE = "admin" as const;

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ["admin", "viewer"], default: "viewer" },
    telegramUserId: { type: Number },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI not found in .env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected.");

  const existing = await User.findOne({ email: TEST_EMAIL.toLowerCase() });
  if (existing) {
    console.log(`Test account ${TEST_EMAIL} already exists (role: ${existing.role}). Skipping.`);
    await mongoose.disconnect();
    process.exit(0);
  }

  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 12);
  const user = await User.create({
    email: TEST_EMAIL.toLowerCase(),
    password: hashedPassword,
    role: TEST_ROLE,
  });

  console.log(`Test account created successfully:`);
  console.log(`  Email: ${user.email}`);
  console.log(`  Role:  ${user.role}`);
  console.log(`  ID:    ${user._id}`);

  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
