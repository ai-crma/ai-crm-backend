import mongoose, { Document, Schema } from "mongoose";

export type TaskStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface ITask extends Document {
  title: string;
  description: string;
  createdBy: string;
  assignedAgent: string;
  parentTaskId?: mongoose.Types.ObjectId;
  status: TaskStatus;
  priority: TaskPriority;
  input?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    createdBy: { type: String, required: true },
    assignedAgent: { type: String, required: true },
    parentTaskId: { type: Schema.Types.ObjectId, ref: "Task", default: null },
    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed", "cancelled"],
      default: "pending",
    },
    priority: { type: String, enum: ["low", "medium", "high", "urgent"], default: "medium" },
    input: { type: Schema.Types.Mixed },
    result: { type: Schema.Types.Mixed },
    error: { type: String },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

taskSchema.index({ status: 1 });
taskSchema.index({ assignedAgent: 1 });
taskSchema.index({ parentTaskId: 1 });
taskSchema.index({ createdAt: -1 });

export const Task = mongoose.model<ITask>("Task", taskSchema);
