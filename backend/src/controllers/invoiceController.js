import pool from "../config/db.js";
import { createStockLog } from "../utils/stockLogs.js";
import {
  httpError,
  isNonEmptyString,
  parsePositiveInteger,
  safeRollback
} from "../utils/validation.js";

export async function getInvoices(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        i.id,
        i.invoice_number AS invoiceNumber,
        i.customer_name AS customerName,
        i.customer_company AS customerCompany,
        i.customer_address AS customerAddress,
        i.customer_tel_no AS customerTelNo,
        i.customer_vat_no AS customerVatNo,
        i.invoice_date AS invoiceDate,
        i.invoice_type AS invoiceType,
        i.vat_percentage AS vatPercentage,
        i.total_amount AS totalAmount,
        COUNT(il.id) AS lineCount
      FROM invoices i
      LEFT JOIN invoice_lines il ON il.invoice_id = i.id
      GROUP BY i.id
      ORDER BY i.id DESC
    `);

    res.json(rows.map((row) => ({
      ...row,
      invoiceType: normalizeInvoiceType(row.invoiceType, row.vatPercentage),
      vatPercentage: Number(row.vatPercentage || 0),
      totalAmount: Number(row.totalAmount || 0)
    })));
  } catch (error) {
    next(error);
  }
}

export async function getInvoiceById(req, res, next) {
  try {
    const id = Number(req.params.id);

    const [[invoice]] = await pool.query(
      `
        SELECT
          id,
          invoice_number AS invoiceNumber,
          customer_name AS customerName,
          customer_company AS customerCompany,
          customer_address AS customerAddress,
          customer_tel_no AS customerTelNo,
          customer_vat_no AS customerVatNo,
          invoice_date AS invoiceDate,
          invoice_type AS invoiceType,
          vat_percentage AS vatPercentage,
          total_amount AS totalAmount
        FROM invoices
        WHERE id = ?
      `,
      [id]
    );

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    const [lines] = await pool.query(
      `
        SELECT
          il.id,
          il.item_id AS itemId,
          items.name AS itemName,
          items.sku,
          il.quantity,
          il.original_unit_price AS originalUnitPrice,
          il.discount_percentage AS discountPercentage,
          il.unit_price AS unitPrice,
          il.line_total AS lineTotal
        FROM invoice_lines il
        INNER JOIN items ON items.id = il.item_id
        WHERE il.invoice_id = ?
      `,
      [id]
    );

    const subtotalAmount = roundCurrency(lines.reduce((sum, line) => sum + Number(line.lineTotal || 0), 0));
    const vatPercentage = Number(invoice.vatPercentage || 0);
    const vatAmount = roundCurrency(subtotalAmount * (vatPercentage / 100));

    res.json({
      ...invoice,
      invoiceType: normalizeInvoiceType(invoice.invoiceType, vatPercentage),
      vatPercentage,
      subtotalAmount,
      vatAmount,
      totalAmount: roundCurrency(Number(invoice.totalAmount || 0)),
      lines
    });
  } catch (error) {
    next(error);
  }
}

export async function createInvoice(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const {
      customerName,
      customerCompany = "",
      customerAddress = "",
      customerTelNo = "",
      customerVatNo = "",
      invoiceDate,
      invoiceType = "invoice",
      vatPercentage,
      lines
    } = req.body;

    if (!isNonEmptyString(customerName) || !isNonEmptyString(invoiceDate) || !Array.isArray(lines) || lines.length === 0) {
      connection.release();
      return res.status(400).json({ message: "Customer, date, and at least one line are required." });
    }

    if (invoiceType !== "invoice" && invoiceType !== "vat_invoice") {
      connection.release();
      return res.status(400).json({ message: "Invoice type must be invoice or VAT invoice." });
    }

    await connection.beginTransaction();

    const invoiceNumber = await getNextInvoiceNumber(connection);

    let subtotalAmount = 0;
    const preparedLines = [];

    for (const line of lines) {
      const itemId = Number(line.itemId);
      const quantity = parsePositiveInteger(line.quantity);

      if (!Number.isInteger(itemId) || itemId <= 0 || !quantity) {
        throw httpError(400, "Invoice lines must include a valid item and quantity.");
      }

      const [[item]] = await connection.query(
        `
          SELECT
            id,
            name,
            unit_price AS unitPrice,
            discount_percentage AS discountPercentage,
            stock_quantity AS stockQuantity
          FROM items
          WHERE id = ?
          FOR UPDATE
        `,
        [itemId]
      );

      if (!item) {
        throw httpError(404, `Item ${itemId} not found.`);
      }

      if (Number(item.stockQuantity) < quantity) {
        throw httpError(400, `Insufficient stock for ${item.name}.`);
      }

      const originalUnitPrice = Number(item.unitPrice);
      const discountPercentage = Number(item.discountPercentage || 0);
      const unitPrice = originalUnitPrice * (1 - (discountPercentage / 100));
      const lineTotal = roundCurrency(unitPrice * quantity);
      subtotalAmount = roundCurrency(subtotalAmount + lineTotal);

      preparedLines.push({
        itemId,
        quantity,
        originalUnitPrice,
        discountPercentage,
        unitPrice,
        lineTotal
      });
    }

    const resolvedVatPercentage = await resolveVatPercentage({
      connection,
      invoiceType,
      requestedVatPercentage: vatPercentage,
      role: req.user?.role
    });

    if (invoiceType === "vat_invoice" && resolvedVatPercentage <= 0) {
      throw httpError(400, "VAT invoices require a VAT percentage greater than 0.");
    }

    const totalAmount = roundCurrency(subtotalAmount * (1 + (resolvedVatPercentage / 100)));

    const [invoiceResult] = await connection.query(
      `
        INSERT INTO invoices (
          invoice_number,
          customer_name,
          customer_company,
          customer_address,
          customer_tel_no,
          customer_vat_no,
          invoice_date,
          invoice_type,
          vat_percentage,
          total_amount
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        invoiceNumber,
        customerName.trim(),
        String(customerCompany || "").trim(),
        String(customerAddress || "").trim(),
        String(customerTelNo || "").trim(),
        String(customerVatNo || "").trim(),
        invoiceDate,
        invoiceType,
        resolvedVatPercentage,
        totalAmount
      ]
    );

    for (const line of preparedLines) {
      await connection.query(
        `
          INSERT INTO invoice_lines (invoice_id, item_id, quantity, original_unit_price, discount_percentage, unit_price, line_total)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [invoiceResult.insertId, line.itemId, line.quantity, line.originalUnitPrice, line.discountPercentage, line.unitPrice, line.lineTotal]
      );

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

    await connection.commit();
    connection.release();

    const [[invoice]] = await pool.query(
      `
        SELECT
          id,
          invoice_number AS invoiceNumber,
          customer_name AS customerName,
          customer_company AS customerCompany,
          customer_address AS customerAddress,
          customer_tel_no AS customerTelNo,
          customer_vat_no AS customerVatNo,
          invoice_date AS invoiceDate,
          invoice_type AS invoiceType,
          vat_percentage AS vatPercentage,
          total_amount AS totalAmount
        FROM invoices
        WHERE id = ?
      `,
      [invoiceResult.insertId]
    );

    res.status(201).json({
      ...invoice,
      invoiceType: normalizeInvoiceType(invoice.invoiceType, invoice.vatPercentage),
      vatPercentage: Number(invoice.vatPercentage || 0),
      subtotalAmount,
      vatAmount: roundCurrency(totalAmount - subtotalAmount),
      totalAmount: roundCurrency(Number(invoice.totalAmount || 0))
    });
  } catch (error) {
    await safeRollback(connection);
    connection.release();
    next(error);
  }
}

export async function deleteInvoice(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      connection.release();
      return res.status(400).json({ message: "Invalid invoice id." });
    }

    await connection.beginTransaction();

    const [[invoice]] = await connection.query(
      `
        SELECT id, invoice_number AS invoiceNumber
        FROM invoices
        WHERE id = ?
        FOR UPDATE
      `,
      [id]
    );

    if (!invoice) {
      throw httpError(404, "Invoice not found.");
    }

    const [[creditNoteRow]] = await connection.query(
      `
        SELECT COUNT(*) AS creditNoteCount
        FROM credit_notes
        WHERE invoice_id = ?
      `,
      [id]
    );

    if (Number(creditNoteRow.creditNoteCount) > 0) {
      throw httpError(409, "Delete related credit notes before deleting this invoice.");
    }

    const [lines] = await connection.query(
      `
        SELECT item_id AS itemId, quantity
        FROM invoice_lines
        WHERE invoice_id = ?
      `,
      [id]
    );

    for (const line of lines) {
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

    await connection.query("DELETE FROM invoices WHERE id = ?", [id]);

    await connection.commit();
    connection.release();

    res.status(204).send();
  } catch (error) {
    await safeRollback(connection);
    connection.release();
    next(error);
  }
}

async function getNextInvoiceNumber(connection) {
  const [[row]] = await connection.query(
    `
      SELECT invoice_number AS invoiceNumber
      FROM invoices
      WHERE invoice_number REGEXP '^INV-[0-9]+$'
      ORDER BY CAST(SUBSTRING_INDEX(invoice_number, '-', -1) AS UNSIGNED) DESC
      LIMIT 1
      FOR UPDATE
    `
  );

  const currentNumber = Number(row?.invoiceNumber?.split("-")[1] || 0);
  return `INV-${String(currentNumber + 1).padStart(4, "0")}`;
}

async function resolveVatPercentage({ connection, invoiceType, requestedVatPercentage, role }) {
  if (invoiceType !== "vat_invoice") {
    return 0;
  }

  if (role === "admin") {
    const parsed = Number(requestedVatPercentage);

    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100) {
      throw httpError(400, "VAT percentage must be a number greater than 0 and up to 100.");
    }

    return parsed;
  }

  const [rows] = await connection.query(
    `
      SELECT vat_percentage AS vatPercentage
      FROM invoices
      WHERE invoice_type = 'vat_invoice'
      ORDER BY id DESC
      LIMIT 1
    `
  );

  return Number(rows[0]?.vatPercentage || 0);
}

function normalizeInvoiceType(invoiceType, vatPercentage) {
  if (invoiceType === "vat_invoice" || Number(vatPercentage || 0) > 0) {
    return "vat_invoice";
  }

  return "invoice";
}

function roundCurrency(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}
