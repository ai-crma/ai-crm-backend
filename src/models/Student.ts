import mongoose, { Document, Schema } from "mongoose";

export interface IStudent extends Document {
  name: string;
  telegramUserId: number;
  username?: string;
  groupId: string;
  coins: number;
  attendanceStats: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
  };
  scores: Record<string, number>;
  status: "active" | "inactive" | "graduated";
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    name: { type: String, required: true, trim: true },
    telegramUserId: { type: Number, required: true, unique: true },
    username: { type: String, trim: true },
    groupId: { type: String, required: true, trim: true },
    coins: { type: Number, default: 0 },
    attendanceStats: {
      total: { type: Number, default: 0 },
      present: { type: Number, default: 0 },
      absent: { type: Number, default: 0 },
      late: { type: Number, default: 0 },
      excused: { type: Number, default: 0 },
    },
    scores: { type: Schema.Types.Map, of: Number, default: {} },
    status: { type: String, enum: ["active", "inactive", "graduated"], default: "active" },
  },
  { timestamps: true }
);

studentSchema.index({ groupId: 1 });
studentSchema.index({ coins: -1 });

export const Student = mongoose.model<IStudent>("Student", studentSchema);
