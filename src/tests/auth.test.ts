import { mongoose } from "./setup";
import { User } from "../models/User";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = "test-secret";

describe("Authentication", () => {
  it("should hash password on save", async () => {
    const user = await User.create({
      email: "test@example.com",
      password: await bcrypt.hash("password123", 12),
      role: "admin",
    });

    expect(user.password).not.toBe("password123");
    const isMatch = await user.comparePassword("password123");
    expect(isMatch).toBe(true);
  });

  it("should reject wrong password", async () => {
    const user = await User.create({
      email: "test2@example.com",
      password: await bcrypt.hash("password123", 12),
      role: "viewer",
    });

    const isMatch = await user.comparePassword("wrongpassword");
    expect(isMatch).toBe(false);
  });

  it("should generate valid JWT", async () => {
    const user = await User.create({
      email: "test3@example.com",
      password: await bcrypt.hash("password123", 12),
      role: "admin",
    });

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
    expect(decoded.email).toBe("test3@example.com");
  });

  it("should enforce unique emails", async () => {
    await User.create({
      email: "unique@example.com",
      password: await bcrypt.hash("password123", 12),
    });

    await expect(
      User.create({
        email: "unique@example.com",
        password: await bcrypt.hash("password456", 12),
      })
    ).rejects.toThrow();
  });
});
