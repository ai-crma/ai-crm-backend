import fs from "fs";
import path from "path";
import pdf from "pdf-parse";
import { config } from "../config";
import { DocumentModel, IDocument } from "../models/Document";
import { createLogger } from "../config/logger";
import { AppError } from "../utils/errors";

const log = createLogger("PDF");
const UPLOAD_DIR = path.join(process.cwd(), "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export interface PDFExtractionResult {
  document: IDocument;
  text: string;
  pageCount: number;
  info: Record<string, unknown>;
}

export async function processPDF(
  fileBuffer: Buffer,
  originalName: string,
  mimeType: string,
  uploadedBy?: string
): Promise<PDFExtractionResult> {
  const maxSizeBytes = config.pdf.maxSizeMb * 1024 * 1024;

  if (fileBuffer.length > maxSizeBytes) {
    throw new AppError(`File too large. Maximum size: ${config.pdf.maxSizeMb}MB`, 400);
  }

  const allowedMimes = ["application/pdf"];
  if (!allowedMimes.includes(mimeType)) {
    throw new AppError("Invalid file type. Only PDF files are allowed.", 400);
  }

  log.info(`Processing PDF: ${originalName} (${(fileBuffer.length / 1024).toFixed(1)}KB)`);

  const document = await DocumentModel.create({
    filename: `${Date.now()}-${originalName.replace(/[^a-zA-Z0-9.-]/g, "_")}`,
    originalName,
    mimeType,
    size: fileBuffer.length,
    uploadedBy,
    status: "processing",
  });

  try {
    const data = await pdf(fileBuffer);

    const safeFilename = document.filename;
    const filePath = path.join(UPLOAD_DIR, safeFilename);
    fs.writeFileSync(filePath, fileBuffer);

    document.extractedText = data.text;
    document.analysis = {
      pageCount: data.numpages,
      info: data.info,
      textLength: data.text.length,
    };
    document.status = "processed";
    await document.save();

    log.info(`PDF processed: ${originalName} (${data.numpages} pages)`);

    return {
      document,
      text: data.text,
      pageCount: data.numpages,
      info: data.info || {},
    };
  } catch (error) {
    document.status = "failed";
    await document.save();
    log.error(`PDF processing failed: ${originalName}`, error);
    throw new AppError("Failed to process PDF file", 500);
  }
}

export async function downloadTelegramDocument(
  fileId: string,
  fileName: string,
  botToken: string
): Promise<Buffer> {
  log.info(`Downloading Telegram document: ${fileName}`);

  const fileUrl = `https://api.telegram.org/file/bot${botToken}/getFile`;
  const response = await fetch(`${fileUrl}?file_id=${fileId}`);
  const data = await response.json() as { ok: boolean; result?: { file_path: string; file_size: number } };

  if (!data.ok || !data.result) {
    throw new AppError("Failed to get file from Telegram", 500);
  }

  if (data.result.file_size > config.pdf.maxSizeMb * 1024 * 1024) {
    throw new AppError("File too large from Telegram", 400);
  }

  const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${data.result.file_path}`;
  const fileResponse = await fetch(downloadUrl);
  const arrayBuffer = await fileResponse.arrayBuffer();

  return Buffer.from(arrayBuffer);
}

export async function getDocuments(page: number = 1, limit: number = 20) {
  const skip = (page - 1) * limit;
  const [documents, total] = await Promise.all([
    DocumentModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    DocumentModel.countDocuments(),
  ]);
  return { documents, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getDocumentById(id: string) {
  return DocumentModel.findById(id);
}
