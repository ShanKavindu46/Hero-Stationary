import { Router } from "express";
import {
  addStock,
  getLowStockProducts
} from "../controllers/inventoryController.js";
import { requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/low-stock", getLowStockProducts);
router.patch("/:id/add-stock", requireRole("admin"), addStock);

export default router;
