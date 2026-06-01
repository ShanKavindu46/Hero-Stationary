import pool from "../config/db.js";
import { createStockLog } from "../utils/stockLogs.js";
import {
  httpError,
  isNonEmptyString,
  parseId,
  parseNonNegativeNumber,
  parsePositiveInteger,
  safeRollback
} from "../utils/validation.js";

export async function getProducts(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        id,
        name,
        sku,
        unit_price AS unitPrice,
        discount_percentage AS discountPercentage,
        ROUND(unit_price * (1 - (discount_percentage / 100)), 2) AS discountedUnitPrice,
        stock_quantity AS stockQuantity,
        reorder_level AS reorderLevel,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM items
      ORDER BY name ASC
    `);

    res.json(rows);
  } catch (error) {
    next(error);
  }
}

export async function createProduct(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const payload = validateProductPayload(req.body);

    await connection.beginTransaction();

    const [result] = await connection.query(
      `
        INSERT INTO items (name, sku, unit_price, discount_percentage, stock_quantity, reorder_level)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [payload.name, payload.sku, payload.unitPrice, payload.discountPercentage, payload.stockQuantity, payload.reorderLevel]
    );

    if (payload.stockQuantity > 0) {
      await createStockLog(connection, {
        itemId: result.insertId,
        changeType: "add",
        quantity: payload.stockQuantity
      });
    }

    await connection.commit();
    connection.release();

    const [[product]] = await pool.query(
      `
        SELECT
          id,
          name,
          sku,
          unit_price AS unitPrice,
          discount_percentage AS discountPercentage,
          ROUND(unit_price * (1 - (discount_percentage / 100)), 2) AS discountedUnitPrice,
          stock_quantity AS stockQuantity,
          reorder_level AS reorderLevel,
          created_at AS createdAt,
          updated_at AS updatedAt
        FROM items
        WHERE id = ?
      `,
      [result.insertId]
    );

    res.status(201).json(product);
  } catch (error) {
    await safeRollback(connection);
    connection.release();

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "SKU already exists." });
    }

    next(error);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid product id." });
    }

    const payload = validateProductPayload(req.body);

    const [result] = await pool.query(
      `
        UPDATE items
        SET name = ?, sku = ?, unit_price = ?, discount_percentage = ?, stock_quantity = ?, reorder_level = ?
        WHERE id = ?
      `,
      [payload.name, payload.sku, payload.unitPrice, payload.discountPercentage, payload.stockQuantity, payload.reorderLevel, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Product not found." });
    }

    const [[product]] = await pool.query(
      `
        SELECT
          id,
          name,
          sku,
          unit_price AS unitPrice,
          discount_percentage AS discountPercentage,
          ROUND(unit_price * (1 - (discount_percentage / 100)), 2) AS discountedUnitPrice,
          stock_quantity AS stockQuantity,
          reorder_level AS reorderLevel,
          created_at AS createdAt,
          updated_at AS updatedAt
        FROM items
        WHERE id = ?
      `,
      [id]
    );

    res.json(product);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "SKU already exists." });
    }

    next(error);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid product id." });
    }

    const [result] = await pool.query("DELETE FROM items WHERE id = ?", [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.status(204).send();
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ message: "Cannot delete a product linked to invoices or credit notes." });
    }

    next(error);
  }
}

export async function addStock(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const id = parseId(req.params.id);
    const quantity = parsePositiveInteger(req.body.quantity);

    if (!id) {
      connection.release();
      return res.status(400).json({ message: "Invalid product id." });
    }

    if (!quantity) {
      connection.release();
      return res.status(400).json({ message: "Quantity must be a positive integer." });
    }

    await connection.beginTransaction();

    const [[product]] = await connection.query(
      `
        SELECT id
        FROM items
        WHERE id = ?
        FOR UPDATE
      `,
      [id]
    );

    if (!product) {
      throw httpError(404, "Product not found.");
    }

    await connection.query(
      `
        UPDATE items
        SET stock_quantity = stock_quantity + ?
        WHERE id = ?
      `,
      [quantity, id]
    );

    await createStockLog(connection, {
      itemId: id,
      changeType: "add",
      quantity
    });

    await connection.commit();
    connection.release();

    const [[updatedProduct]] = await pool.query(
      `
        SELECT
          id,
          name,
          sku,
          unit_price AS unitPrice,
          discount_percentage AS discountPercentage,
          ROUND(unit_price * (1 - (discount_percentage / 100)), 2) AS discountedUnitPrice,
          stock_quantity AS stockQuantity,
          reorder_level AS reorderLevel,
          created_at AS createdAt,
          updated_at AS updatedAt
        FROM items
        WHERE id = ?
      `,
      [id]
    );

    res.json(updatedProduct);
  } catch (error) {
    await safeRollback(connection);
    connection.release();
    next(error);
  }
}

export async function getLowStockProducts(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        id,
        name,
        sku,
        unit_price AS unitPrice,
        discount_percentage AS discountPercentage,
        ROUND(unit_price * (1 - (discount_percentage / 100)), 2) AS discountedUnitPrice,
        stock_quantity AS stockQuantity,
        reorder_level AS reorderLevel,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM items
      WHERE stock_quantity <= reorder_level
      ORDER BY stock_quantity ASC, name ASC
    `);

    res.json(rows);
  } catch (error) {
    next(error);
  }
}

function validateProductPayload(body) {
  const name = isNonEmptyString(body.name) ? body.name.trim() : null;
  const sku = isNonEmptyString(body.sku) ? body.sku.trim().toUpperCase() : null;
  const unitPrice = parseNonNegativeNumber(body.unitPrice);
  const discountPercentage = parseNonNegativeNumber(body.discountPercentage);
  const stockQuantity = parseNonNegativeNumber(body.stockQuantity);
  const reorderLevel = parseNonNegativeNumber(body.reorderLevel);

  if (!name) {
    throw httpError(400, "Product name is required.");
  }

  if (!sku) {
    throw httpError(400, "SKU is required.");
  }

  if (unitPrice === null) {
    throw httpError(400, "Unit price must be a non-negative number.");
  }

  if (discountPercentage === null || discountPercentage > 100) {
    throw httpError(400, "Discount percentage must be between 0 and 100.");
  }

  if (stockQuantity === null || !Number.isInteger(stockQuantity)) {
    throw httpError(400, "Stock quantity must be a non-negative integer.");
  }

  if (reorderLevel === null || !Number.isInteger(reorderLevel)) {
    throw httpError(400, "Reorder level must be a non-negative integer.");
  }

  return {
    name,
    sku,
    unitPrice,
    discountPercentage,
    stockQuantity,
    reorderLevel
  };
}
