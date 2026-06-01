import cors from "cors";
import express from "express";
import authRoutes from "./routes/authRoutes.js";
import creditNoteRoutes from "./routes/creditNoteRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import { requireAuth } from "./middleware/authMiddleware.js";
import productRoutes from "./routes/productRoutes.js";
import userRoutes from "./routes/userRoutes.js";

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("CORS origin not allowed."));
  }
}));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", requireAuth, dashboardRoutes);
app.use("/api/products", requireAuth, productRoutes);
app.use("/api/items", requireAuth, productRoutes);
app.use("/api/inventory", requireAuth, inventoryRoutes);
app.use("/api/invoices", requireAuth, invoiceRoutes);
app.use("/api/credit-notes", requireAuth, creditNoteRoutes);
app.use("/api/users", requireAuth, userRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || "Internal server error"
  });
});

export default app;
