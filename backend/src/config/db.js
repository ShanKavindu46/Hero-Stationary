import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const useSsl = String(process.env.DB_SSL || "false").toLowerCase() === "true";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "hero_stationary",
  waitForConnections: true,
  connectionLimit: 10,
  ssl: useSsl
    ? {
        rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || "true").toLowerCase() === "true"
      }
    : undefined
});

export default pool;
