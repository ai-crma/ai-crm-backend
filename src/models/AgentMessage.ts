import mongoose, { Document, Schema } from "mongoose";

export type AgentMessageType = "task" | "result" | "question" | "notification" | "error" | "system";

export interface IAgentMessage extends Document {
  fromAgent: string;
  toAgent: string;
  taskId?: mongoose.Types.ObjectId;
  message: string;
  type: AgentMessageType;
  metadata?: Record<string, unknown>;
  timestamp: Date;
}

const agentMessageSchema = new Schema<IAgentMessage>(
  {
    fromAgent: { type: String, required: true },
    toAgent: { type: String, required: true },
    taskId: { type: Schema.Types.ObjectId, ref: "Task", default: null },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ["task", "result", "question", "notification", "error", "system"],
      required: true,
    },
    metadata: { type: Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

agentMessageSchema.index({ fromAgent: 1, toAgent: 1 });
agentMessageSchema.index({ taskId: 1 });
agentMessageSchema.index({ timestamp: -1 });

export const AgentMessage = mongoose.model<IAgentMessage>("AgentMessage", agentMessageSchema);
