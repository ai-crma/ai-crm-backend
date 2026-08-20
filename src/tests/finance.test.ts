import { FinanceTransaction } from "../models/FinanceTransaction";

describe("Finance", () => {
  it("should create income transaction", async () => {
    const tx = await FinanceTransaction.create({
      type: "income",
      amount: 500,
      category: "tuition",
      description: "Monthly tuition fee",
      createdBy: "admin",
    });

    expect(tx.type).toBe("income");
    expect(tx.amount).toBe(500);
  });

  it("should create expense transaction", async () => {
    const tx = await FinanceTransaction.create({
      type: "expense",
      amount: 100,
      category: "supplies",
      description: "Purchased markers",
      createdBy: "admin",
    });

    expect(tx.type).toBe("expense");
  });

  it("should calculate balance", async () => {
    await FinanceTransaction.create({ type: "income", amount: 1000, category: "tuition", description: "Fee 1" });
    await FinanceTransaction.create({ type: "income", amount: 500, category: "donation", description: "Donation" });
    await FinanceTransaction.create({ type: "expense", amount: 300, category: "supplies", description: "Supplies" });

    const income = await FinanceTransaction.aggregate([
      { $match: { type: "income" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const expenses = await FinanceTransaction.aggregate([
      { $match: { type: "expense" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    const totalIncome = income[0]?.total || 0;
    const totalExpense = expenses[0]?.total || 0;

    expect(totalIncome).toBe(1500);
    expect(totalExpense).toBe(300);
    expect(totalIncome - totalExpense).toBe(1200);
  });

  it("should group expenses by category", async () => {
    await FinanceTransaction.create({ type: "expense", amount: 100, category: "food", description: "Food 1" });
    await FinanceTransaction.create({ type: "expense", amount: 50, category: "food", description: "Food 2" });
    await FinanceTransaction.create({ type: "expense", amount: 200, category: "supplies", description: "Supplies" });

    const byCategory = await FinanceTransaction.aggregate([
      { $match: { type: "expense" } },
      { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]);

    expect(byCategory[0]._id).toBe("supplies");
    expect(byCategory[0].total).toBe(200);
  });
});
