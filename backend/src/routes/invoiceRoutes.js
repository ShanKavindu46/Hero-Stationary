import { Router } from "express";
import {
  createInvoice,
  deleteInvoice,
  getInvoiceById,
  getInvoices
} from "../controllers/invoiceController.js";
import { requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", getInvoices);
router.get("/:id", getInvoiceById);
router.post("/", createInvoice);
router.delete("/:id", requireRole("admin"), deleteInvoice);

export default router;
