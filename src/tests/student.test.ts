import { Student } from "../models/Student";

describe("Student CRUD", () => {
  it("should create a student", async () => {
    const student = await Student.create({
      name: "Ali Valiyev",
      telegramUserId: 12345678,
      username: "ali_v",
      groupId: "group-1",
      coins: 100,
    });

    expect(student.name).toBe("Ali Valiyev");
    expect(student.coins).toBe(100);
    expect(student.status).toBe("active");
  });

  it("should update student coins", async () => {
    const student = await Student.create({
      name: "Vali Karimov",
      telegramUserId: 23456789,
      groupId: "group-1",
      coins: 50,
    });

    student.coins += 30;
    await student.save();

    const updated = await Student.findById(student._id);
    expect(updated?.coins).toBe(80);
  });

  it("should enforce unique telegramUserId", async () => {
    await Student.create({
      name: "Student 1",
      telegramUserId: 99999,
      groupId: "group-1",
    });

    await expect(
      Student.create({
        name: "Student 2",
        telegramUserId: 99999,
        groupId: "group-1",
      })
    ).rejects.toThrow();
  });

  it("should find students by groupId", async () => {
    await Student.create({ name: "A", telegramUserId: 1, groupId: "group-a" });
    await Student.create({ name: "B", telegramUserId: 2, groupId: "group-a" });
    await Student.create({ name: "C", telegramUserId: 3, groupId: "group-b" });

    const groupA = await Student.find({ groupId: "group-a" });
    expect(groupA.length).toBe(2);
  });

  it("should sort by coins descending", async () => {
    await Student.create({ name: "Low", telegramUserId: 10, groupId: "g1", coins: 10 });
    await Student.create({ name: "High", telegramUserId: 11, groupId: "g1", coins: 100 });
    await Student.create({ name: "Mid", telegramUserId: 12, groupId: "g1", coins: 50 });

    const sorted = await Student.find().sort({ coins: -1 });
    expect(sorted[0].name).toBe("High");
    expect(sorted[2].name).toBe("Low");
  });
});
