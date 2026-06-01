import { Router } from "express";
import {
  createCreditNote,
  deleteCreditNote,
  getCreditNoteById,
  getCreditNotes
} from "../controllers/creditNoteController.js";
import { requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", getCreditNotes);
router.get("/:id", getCreditNoteById);
router.post("/", createCreditNote);
router.delete("/:id", requireRole("admin"), deleteCreditNote);

export default router;
