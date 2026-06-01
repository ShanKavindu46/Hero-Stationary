import { Router } from "express";
import { changeEmployeePassword, createUserAccount, deleteEmployeeAccount, listUsers } from "../controllers/userController.js";
import { requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", requireRole("admin"), listUsers);
router.post("/", requireRole("admin"), createUserAccount);
router.patch("/:id/password", requireRole("admin"), changeEmployeePassword);
router.delete("/:id", requireRole("admin"), deleteEmployeeAccount);

export default router;
