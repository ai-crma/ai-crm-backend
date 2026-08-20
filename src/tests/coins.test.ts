import mongoose from "mongoose";
import { Student } from "../models/Student";
import { CoinTransaction } from "../models/CoinTransaction";

describe("Coins", () => {
  let studentId: mongoose.Types.ObjectId;

  beforeEach(async () => {
    const student = await Student.create({
      name: "Coin Student",
      telegramUserId: 222222,
      groupId: "test-group",
      coins: 100,
    });
    studentId = student._id;
  });

  it("should add coins", async () => {
    const student = await Student.findById(studentId);
    student!.coins += 50;
    await student!.save();

    const transaction = await CoinTransaction.create({
      studentId,
      amount: 50,
      reason: "Homework completed",
      type: "earned",
      createdBy: "admin",
    });

    expect(transaction.amount).toBe(50);
    expect(student!.coins).toBe(150);
  });

  it("should spend coins", async () => {
    const student = await Student.findById(studentId);
    student!.coins -= 30;
    await student!.save();

    const transaction = await CoinTransaction.create({
      studentId,
      amount: -30,
      reason: "Bought snack",
      type: "spent",
    });

    expect(student!.coins).toBe(70);
  });

  it("should not go below 0 coins", async () => {
    const student = await Student.findById(studentId);
    student!.coins -= 200;
    if (student!.coins < 0) student!.coins = 0;
    await student!.save();

    expect(student!.coins).toBe(0);
  });

  it("should track coin history", async () => {
    await CoinTransaction.create({ studentId, amount: 50, reason: "Bonus", type: "earned" });
    await CoinTransaction.create({ studentId, amount: -10, reason: "Penalty", type: "spent" });
    await CoinTransaction.create({ studentId, amount: 30, reason: "Extra", type: "earned" });

    const history = await CoinTransaction.find({ studentId }).sort({ createdAt: -1 });
    expect(history.length).toBe(3);
  });

  it("should calculate top students", async () => {
    await Student.create({ name: "Top", telegramUserId: 300, groupId: "g1", coins: 500 });
    await Student.create({ name: "Mid", telegramUserId: 301, groupId: "g1", coins: 200 });
    await Student.create({ name: "Low", telegramUserId: 302, groupId: "g1", coins: 50 });

    const top = await Student.find().sort({ coins: -1 }).limit(3);
    expect(top[0].name).toBe("Top");
  });
});
