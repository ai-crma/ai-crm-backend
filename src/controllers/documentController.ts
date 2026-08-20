import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDocuments, getDocumentById } from "../pdf";
import { NotFoundError } from "../utils/errors";

export async function getDocumentsHandler(req: AuthRequest, res: Response): Promise<void> {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const result = await getDocuments(page, limit);
  res.json(result);
}

export async function getDocumentByIdHandler(req: AuthRequest, res: Response): Promise<void> {
  const doc = await getDocumentById(req.params.id as string);
  if (!doc) throw new NotFoundError("Document");
  res.json({ document: doc });
}
