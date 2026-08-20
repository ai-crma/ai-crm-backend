import mongoose, { Document, Schema } from "mongoose";

export interface IConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export interface IConversationHistory extends Document {
  userId: number;
  username?: string;
  agentId: string;
  messages: IConversationMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const conversationMessageSchema = new Schema<IConversationMessage>(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationHistorySchema = new Schema<IConversationHistory>(
  {
    userId: { type: Number, required: true },
    username: { type: String },
    agentId: { type: String, required: true },
    messages: { type: [conversationMessageSchema], default: [] },
  },
  { timestamps: true }
);

conversationHistorySchema.index({ userId: 1, agentId: 1 }, { unique: true });
conversationHistorySchema.index({ updatedAt: -1 });

export const ConversationHistory = mongoose.model<IConversationHistory>(
  "ConversationHistory",
  conversationHistorySchema
);
