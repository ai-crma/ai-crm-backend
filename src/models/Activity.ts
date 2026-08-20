import mongoose, { Document, Schema } from "mongoose";

export interface IActivity extends Document {
  action: string;
  entity: string;
  entityId?: mongoose.Types.ObjectId;
  agent?: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const activitySchema = new Schema<IActivity>(
  {
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId },
    agent: { type: String },
    description: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ entity: 1, action: 1 });
activitySchema.index({ agent: 1 });

export const Activity = mongoose.model<IActivity>("Activity", activitySchema);
