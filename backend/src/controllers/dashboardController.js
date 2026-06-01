import pool from "../config/db.js";

const SALES_PERIODS = {
  daily: 7,
  weekly: 8,
  monthly: 12,
  yearly: 5
};

export async function getDashboardSummary(req, res, next) {
  try {
    const salesPeriod = getSalesPeriod(req.query.period);
    const [inventoryResult, invoiceResult, creditResult, salesReport] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) AS totalItems,
          COALESCE(SUM(stock_quantity), 0) AS totalUnits,
          COALESCE(SUM(CASE WHEN stock_quantity <= reorder_level THEN 1 ELSE 0 END), 0) AS lowStockItems
        FROM items
      `),
      pool.query(`
        SELECT
          COUNT(*) AS totalInvoices,
          COALESCE(SUM(total_amount), 0) AS totalSales
        FROM invoices
      `),
      pool.query(`
        SELECT
          COUNT(*) AS totalCreditNotes,
          COALESCE(SUM(total_amount), 0) AS totalCredits
        FROM credit_notes
      `),
      getSalesReport(salesPeriod)
    ]);

    const [[inventoryStats]] = inventoryResult;
    const [[invoiceStats]] = invoiceResult;
    const [[creditStats]] = creditResult;

    res.json({
      ...inventoryStats,
      ...invoiceStats,
      ...creditStats,
      salesReport
    });
  } catch (error) {
    next(error);
  }
}

function getSalesPeriod(value) {
  return SALES_PERIODS[value] ? value : "monthly";
}

async function getSalesReport(period) {
  const periods = buildPeriods(period);
  const [rows] = await pool.query(
    `
      SELECT
        ${getPeriodKeyExpression(period)} AS periodKey,
        COUNT(*) AS totalInvoices,
        COALESCE(SUM(total_amount), 0) AS totalSales
      FROM invoices
      WHERE invoice_date >= ?
      GROUP BY periodKey
      ORDER BY periodKey ASC
    `,
    [periods[0].periodStart]
  );

  const rowMap = new Map(
    rows.map((row) => [
      row.periodKey,
      {
        totalInvoices: Number(row.totalInvoices || 0),
        totalSales: Number(row.totalSales || 0)
      }
    ])
  );

  const entries = periods.map((entry) => {
    const values = rowMap.get(entry.periodStart) || { totalInvoices: 0, totalSales: 0 };
    return {
      label: entry.label,
      periodStart: entry.periodStart,
      totalInvoices: values.totalInvoices,
      totalSales: values.totalSales
    };
  });

  return {
    period,
    entries,
    totalInvoices: entries.reduce((sum, entry) => sum + entry.totalInvoices, 0),
    totalSales: entries.reduce((sum, entry) => sum + entry.totalSales, 0)
  };
}

function getPeriodKeyExpression(period) {
  switch (period) {
    case "daily":
      return "DATE_FORMAT(invoice_date, '%Y-%m-%d')";
    case "weekly":
      return "DATE_FORMAT(DATE_SUB(invoice_date, INTERVAL WEEKDAY(invoice_date) DAY), '%Y-%m-%d')";
    case "monthly":
      return "DATE_FORMAT(invoice_date, '%Y-%m-01')";
    case "yearly":
      return "DATE_FORMAT(invoice_date, '%Y-01-01')";
    default:
      return "DATE_FORMAT(invoice_date, '%Y-%m-01')";
  }
}

function buildPeriods(period) {
  const count = SALES_PERIODS[period];
  const current = getCurrentPeriodStart(period);
  const periods = [];

  for (let index = count - 1; index >= 0; index -= 1) {
    const periodDate = shiftPeriod(current, period, -index);
    periods.push({
      periodStart: formatDateKey(periodDate),
      label: formatPeriodLabel(periodDate, period)
    });
  }

  return periods;
}

function getCurrentPeriodStart(period) {
  const now = new Date();

  switch (period) {
    case "daily":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case "weekly":
      return shiftDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()), -getWeekdayIndex(now));
    case "monthly":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "yearly":
      return new Date(now.getFullYear(), 0, 1);
    default:
      return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}

function shiftPeriod(date, period, amount) {
  switch (period) {
    case "daily":
      return shiftDate(date, amount);
    case "weekly":
      return shiftDate(date, amount * 7);
    case "monthly":
      return new Date(date.getFullYear(), date.getMonth() + amount, 1);
    case "yearly":
      return new Date(date.getFullYear() + amount, 0, 1);
    default:
      return new Date(date.getFullYear(), date.getMonth() + amount, 1);
  }
}

function shiftDate(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function getWeekdayIndex(date) {
  return (date.getDay() + 6) % 7;
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPeriodLabel(date, period) {
  switch (period) {
    case "daily":
      return new Intl.DateTimeFormat("en-LK", {
        month: "short",
        day: "numeric"
      }).format(date);
    case "weekly": {
      const endDate = shiftDate(date, 6);
      const formatter = new Intl.DateTimeFormat("en-LK", {
        month: "short",
        day: "numeric"
      });
      return `${formatter.format(date)} - ${formatter.format(endDate)}`;
    }
    case "monthly":
      return new Intl.DateTimeFormat("en-LK", {
        month: "short",
        year: "numeric"
      }).format(date);
    case "yearly":
      return String(date.getFullYear());
    default:
      return new Intl.DateTimeFormat("en-LK", {
        month: "short",
        year: "numeric"
      }).format(date);
  }
}
