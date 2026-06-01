import pool from "../config/db.js";

export async function initializeCatalog() {
  const [rows] = await pool.query(
    `
      SELECT COUNT(*) AS count
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'items'
        AND COLUMN_NAME = 'discount_percentage'
    `
  );

  if (Number(rows[0]?.count || 0) === 0) {
    await pool.query(`
      ALTER TABLE items
      ADD COLUMN discount_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0
      AFTER unit_price
    `);
  }
}
