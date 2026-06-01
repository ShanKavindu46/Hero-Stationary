import pool from "../config/db.js";

export async function initializeSalesSchema() {
  await ensureColumn({
    tableName: "invoices",
    columnName: "customer_company",
    definition: "VARCHAR(180) NOT NULL DEFAULT '' AFTER customer_name"
  });

  await ensureColumn({
    tableName: "invoices",
    columnName: "customer_address",
    definition: "VARCHAR(255) NOT NULL DEFAULT '' AFTER customer_company"
  });

  await ensureColumn({
    tableName: "invoices",
    columnName: "customer_tel_no",
    definition: "VARCHAR(50) NOT NULL DEFAULT '' AFTER customer_address"
  });

  await ensureColumn({
    tableName: "invoices",
    columnName: "customer_vat_no",
    definition: "VARCHAR(80) NOT NULL DEFAULT '' AFTER customer_tel_no"
  });

  await ensureColumn({
    tableName: "invoice_lines",
    columnName: "original_unit_price",
    definition: "DECIMAL(10, 2) NOT NULL DEFAULT 0 AFTER quantity"
  });

  await ensureColumn({
    tableName: "invoice_lines",
    columnName: "discount_percentage",
    definition: "DECIMAL(5, 2) NOT NULL DEFAULT 0 AFTER original_unit_price"
  });

  await ensureColumn({
    tableName: "invoices",
    columnName: "invoice_type",
    definition: "ENUM('invoice', 'vat_invoice') NOT NULL DEFAULT 'invoice' AFTER invoice_date"
  });

  await ensureColumn({
    tableName: "invoices",
    columnName: "vat_percentage",
    definition: "DECIMAL(5, 2) NOT NULL DEFAULT 0 AFTER invoice_type"
  });

  await pool.query(`
    UPDATE invoice_lines
    SET original_unit_price = unit_price
    WHERE original_unit_price = 0
  `);
}

async function ensureColumn({ tableName, columnName, definition }) {
  const [rows] = await pool.query(
    `
      SELECT COUNT(*) AS count
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?
    `,
    [tableName, columnName]
  );

  if (Number(rows[0]?.count || 0) === 0) {
    await pool.query(`
      ALTER TABLE ${tableName}
      ADD COLUMN ${columnName} ${definition}
    `);
  }
}
