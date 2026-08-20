import { Router } from "express";
import { getDocumentsHandler, getDocumentByIdHandler } from "../controllers/documentController";
import { authenticate } from "../middleware/auth";
import { wrap } from "../utils/asyncHandler";

const router = Router();

router.use(authenticate);

router.get("/", wrap(getDocumentsHandler));
router.get("/:id", wrap(getDocumentByIdHandler));

export default router;
