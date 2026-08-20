import mongoose, { Document, Schema } from "mongoose";

export interface IDocument extends Document {
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy?: string;
  telegramFileId?: string;
  extractedText?: string;
  analysis?: Record<string, unknown>;
  status: "uploaded" | "processing" | "processed" | "failed";
  createdAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: String },
    telegramFileId: { type: String },
    extractedText: { type: String },
    analysis: { type: Schema.Types.Mixed },
    status: { type: String, enum: ["uploaded", "processing", "processed", "failed"], default: "uploaded" },
  },
  { timestamps: true }
);

documentSchema.index({ status: 1 });
documentSchema.index({ createdAt: -1 });

export const DocumentModel = mongoose.model<IDocument>("Document", documentSchema);
