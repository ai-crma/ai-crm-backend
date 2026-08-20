import mongoose, { Document, Schema } from "mongoose";

export interface IReminder extends Document {
  message: string;
  scheduledAtUTC: Date;
  scheduledAtTashkent: string;
  targetUserId: number;
  targetUsername?: string;
  createdByUserId: number;
  createdByUsername?: string;
  status: "pending" | "delivered" | "failed";
  retryCount: number;
  lastError?: string;
  deliveredAt?: Date;
  createdAt: Date;
}

const reminderSchema = new Schema<IReminder>(
  {
    message: { type: String, required: true, trim: true },
    scheduledAtUTC: { type: Date, required: true },
    scheduledAtTashkent: { type: String, required: true },
    targetUserId: { type: Number, required: true },
    targetUsername: { type: String },
    createdByUserId: { type: Number, required: true },
    createdByUsername: { type: String },
    status: { type: String, enum: ["pending", "delivered", "failed"], default: "pending" },
    retryCount: { type: Number, default: 0 },
    lastError: { type: String },
    deliveredAt: { type: Date },
  },
  { timestamps: true }
);

reminderSchema.index({ status: 1, scheduledAtUTC: 1 });
reminderSchema.index({ targetUserId: 1 });

export const Reminder = mongoose.model<IReminder>("Reminder", reminderSchema);
