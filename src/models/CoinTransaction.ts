import mongoose, { Document, Schema } from "mongoose";

export interface ICoinTransaction extends Document {
  studentId: mongoose.Types.ObjectId;
  amount: number;
  reason: string;
  createdBy?: string;
  type: "earned" | "spent" | "adjustment";
  createdAt: Date;
}

const coinTransactionSchema = new Schema<ICoinTransaction>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    createdBy: { type: String },
    type: { type: String, enum: ["earned", "spent", "adjustment"], required: true },
  },
  { timestamps: true }
);

coinTransactionSchema.index({ studentId: 1, createdAt: -1 });
coinTransactionSchema.index({ type: 1 });

export const CoinTransaction = mongoose.model<ICoinTransaction>("CoinTransaction", coinTransactionSchema);
