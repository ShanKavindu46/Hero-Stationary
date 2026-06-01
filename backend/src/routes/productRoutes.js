import { Router } from "express";
import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct
} from "../controllers/productController.js";
import { requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", getProducts);
router.post("/", requireRole("admin"), createProduct);
router.put("/:id", requireRole("admin"), updateProduct);
router.delete("/:id", requireRole("admin"), deleteProduct);

export default router;
