import pool from "../config/db.js";
import { createStockLog } from "../utils/stockLogs.js";
import {
  httpError,
  isNonEmptyString,
  parsePositiveInteger,
  safeRollback
} from "../utils/validation.js";

export async function getCreditNotes(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        cn.id,
        cn.credit_note_number AS creditNoteNumber,
        cn.invoice_id AS invoiceId,
        i.invoice_number AS invoiceNumber,
        cn.credit_date AS creditDate,
        cn.reason,
        cn.total_amount AS totalAmount,
        COUNT(cnl.id) AS lineCount
      FROM credit_notes cn
      INNER JOIN invoices i ON i.id = cn.invoice_id
      LEFT JOIN credit_note_lines cnl ON cnl.credit_note_id = cn.id
      GROUP BY cn.id
      ORDER BY cn.id DESC
    `);

    res.json(rows);
  } catch (error) {
    next(error);
  }
}

export async function getCreditNoteById(req, res, next) {
  try {
    const id = Number(req.params.id);

    const [[creditNote]] = await pool.query(
      `
        SELECT
          cn.id,
          cn.credit_note_number AS creditNoteNumber,
          cn.invoice_id AS invoiceId,
          i.invoice_number AS invoiceNumber,
          i.customer_name AS customerName,
          cn.credit_date AS creditDate,
          cn.reason,
          cn.total_amount AS totalAmount
        FROM credit_notes cn
        INNER JOIN invoices i ON i.id = cn.invoice_id
        WHERE cn.id = ?
      `,
      [id]
    );

    if (!creditNote) {
      return res.status(404).json({ message: "Credit note not found." });
    }

    const [lines] = await pool.query(
      `
        SELECT
          cnl.id,
          cnl.item_id AS itemId,
          items.name AS itemName,
          items.sku,
          cnl.quantity,
          cnl.unit_price AS unitPrice,
          cnl.line_total AS lineTotal
        FROM credit_note_lines cnl
        INNER JOIN items ON items.id = cnl.item_id
        WHERE cnl.credit_note_id = ?
      `,
      [id]
    );

    res.json({ ...creditNote, lines });
  } catch (error) {
    next(error);
  }
}

export async function createCreditNote(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const { invoiceId, creditDate, reason = "", lines } = req.body;

    if (!Number.isInteger(Number(invoiceId)) || !isNonEmptyString(creditDate) || !Array.isArray(lines) || lines.length === 0) {
      connection.release();
      return res.status(400).json({ message: "Invoice, date, and return lines are required." });
    }

    await connection.beginTransaction();

    const [[invoice]] = await connection.query(
      `
        SELECT id
        FROM invoices
        WHERE id = ?
      `,
      [invoiceId]
    );

    if (!invoice) {
      throw httpError(404, "Invoice not found.");
    }

    const creditNoteNumber = await getNextCreditNoteNumber(connection);

    let totalAmount = 0;
    const preparedLines = [];

    for (const line of lines) {
      const itemId = Number(line.itemId);
      const quantity = parsePositiveInteger(line.quantity);

      if (!Number.isInteger(itemId) || itemId <= 0 || !quantity) {
        throw httpError(400, "Credit note lines must include a valid item and quantity.");
      }

      const [[invoiceLine]] = await connection.query(
        `
          SELECT
            il.item_id AS itemId,
            il.quantity AS soldQuantity,
            il.unit_price AS unitPrice
          FROM invoice_lines il
          WHERE il.invoice_id = ? AND il.item_id = ?
        `,
        [invoiceId, itemId]
      );

      if (!invoiceLine) {
        throw httpError(400, "Selected item does not belong to the invoice.");
      }

      const [[creditedRow]] = await connection.query(
        `
          SELECT COALESCE(SUM(cnl.quantity), 0) AS creditedQuantity
          FROM credit_note_lines cnl
          INNER JOIN credit_notes cn ON cn.id = cnl.credit_note_id
          WHERE cn.invoice_id = ? AND cnl.item_id = ?
        `,
        [invoiceId, itemId]
      );

      const remaining = Number(invoiceLine.soldQuantity) - Number(creditedRow.creditedQuantity);
      if (quantity > remaining) {
        throw httpError(400, "Return quantity exceeds remaining credited balance.");
      }

      const unitPrice = Number(invoiceLine.unitPrice);
      totalAmount += unitPrice * quantity;
      preparedLines.push({
        itemId,
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity
      });
    }

    const [creditNoteResult] = await connection.query(
      `
        INSERT INTO credit_notes (credit_note_number, invoice_id, credit_date, reason, total_amount)
        VALUES (?, ?, ?, ?, ?)
      `,
      [creditNoteNumber, invoiceId, creditDate, typeof reason === "string" ? reason.trim() : "", totalAmount]
    );

    for (const line of preparedLines) {
      await connection.query(
        `
          INSERT INTO credit_note_lines (credit_note_id, item_id, quantity, unit_price, line_total)
          VALUES (?, ?, ?, ?, ?)
        `,
        [creditNoteResult.insertId, line.itemId, line.quantity, line.unitPrice, line.lineTotal]
      );

      await connection.query(
        `
          UPDATE items
          SET stock_quantity = stock_quantity + ?
          WHERE id = ?
        `,
        [line.quantity, line.itemId]
      );

      await createStockLog(connection, {
        itemId: line.itemId,
        changeType: "return",
        quantity: line.quantity
      });
    }

    await connection.commit();
    connection.release();

    const [[creditNote]] = await pool.query(
      `
        SELECT
          id,
          credit_note_number AS creditNoteNumber,
          invoice_id AS invoiceId,
          credit_date AS creditDate,
          reason,
          total_amount AS totalAmount
        FROM credit_notes
        WHERE id = ?
      `,
      [creditNoteResult.insertId]
    );

    res.status(201).json(creditNote);
  } catch (error) {
    await safeRollback(connection);
    connection.release();
    next(error);
  }
}

export async function deleteCreditNote(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      connection.release();
      return res.status(400).json({ message: "Invalid credit note id." });
    }

    await connection.beginTransaction();

    const [[creditNote]] = await connection.query(
      `
        SELECT id
        FROM credit_notes
        WHERE id = ?
        FOR UPDATE
      `,
      [id]
    );

    if (!creditNote) {
      throw httpError(404, "Credit note not found.");
    }

    const [lines] = await connection.query(
      `
        SELECT item_id AS itemId, quantity
        FROM credit_note_lines
        WHERE credit_note_id = ?
      `,
      [id]
    );

    for (const line of lines) {
      const [[item]] = await connection.query(
        `
          SELECT id, name, stock_quantity AS stockQuantity
          FROM items
          WHERE id = ?
          FOR UPDATE
        `,
        [line.itemId]
      );

      if (!item) {
        throw httpError(404, `Item ${line.itemId} not found.`);
      }

      if (Number(item.stockQuantity) < Number(line.quantity)) {
        throw httpError(409, `Cannot delete credit note because stock for ${item.name} is too low.`);
      }

      await connection.query(
        `
          UPDATE items
          SET stock_quantity = stock_quantity - ?
          WHERE id = ?
        `,
        [line.quantity, line.itemId]
      );

      await createStockLog(connection, {
        itemId: line.itemId,
        changeType: "sell",
        quantity: line.quantity
      });
    }

    await connection.query("DELETE FROM credit_notes WHERE id = ?", [id]);

    await connection.commit();
    connection.release();

    res.status(204).send();
  } catch (error) {
    await safeRollback(connection);
    connection.release();
    next(error);
  }
}

async function getNextCreditNoteNumber(connection) {
  const [[row]] = await connection.query(
    `
      SELECT credit_note_number AS creditNoteNumber
      FROM credit_notes
      WHERE credit_note_number REGEXP '^CRN-[0-9]+$'
      ORDER BY CAST(SUBSTRING_INDEX(credit_note_number, '-', -1) AS UNSIGNED) DESC
      LIMIT 1
      FOR UPDATE
    `
  );

  const currentNumber = Number(row?.creditNoteNumber?.split("-")[1] || 0);
  return `CRN-${String(currentNumber + 1).padStart(4, "0")}`;
}
