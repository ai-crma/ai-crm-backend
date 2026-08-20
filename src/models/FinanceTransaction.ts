import mongoose, { Document, Schema } from "mongoose";

export interface IFinanceTransaction extends Document {
  type: "income" | "expense";
  amount: number;
  category: string;
  description: string;
  createdBy?: string;
  date: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const financeTransactionSchema = new Schema<IFinanceTransaction>(
  {
    type: { type: String, enum: ["income", "expense"], required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    createdBy: { type: String },
    date: { type: Date, required: true, default: Date.now },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

financeTransactionSchema.index({ type: 1, date: -1 });
financeTransactionSchema.index({ category: 1 });

export const FinanceTransaction = mongoose.model<IFinanceTransaction>(
  "FinanceTransaction",
  financeTransactionSchema
);
