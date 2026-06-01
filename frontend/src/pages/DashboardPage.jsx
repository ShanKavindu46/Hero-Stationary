import React, { useMemo, useState } from "react";

const currency = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 2
});

const SALES_FILTERS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom" }
];

export function DashboardPage({ summary, invoices, lowStockProducts, loading, salesPeriod, onSalesPeriodChange }) {
  const [customRange, setCustomRange] = useState(() => ({
    startDate: getDefaultCustomStartDate(),
    endDate: formatDateKey(new Date())
  }));

  const salesReport = useMemo(
    () => buildSalesReport(invoices, salesPeriod, customRange),
    [invoices, salesPeriod, customRange]
  );

  return (
    <div className="page-stack">
      <section className="stats-grid">
        <StatCard label="Total Products" value={summary?.totalItems ?? 0} />
        <StatCard label="Low Stock Alerts" value={summary?.lowStockItems ?? 0} />
        <StatCard label="Total Units" value={summary?.totalUnits ?? 0} />
        <StatCard label="Sales Total" value={currency.format(summary?.totalSales ?? 0)} />
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Sales</p>
            <h2>Sales report</h2>
          </div>
          <label className="toolbar-field dashboard-filter">
            Filter
            <select value={salesPeriod} onChange={(event) => onSalesPeriodChange(event.target.value)}>
              {SALES_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </label>
        </div>

        {salesPeriod === "custom" ? (
          <div className="sales-range-grid">
            <label className="toolbar-field">
              From
              <input
                type="date"
                value={customRange.startDate}
                onChange={(event) => setCustomRange((current) => ({ ...current, startDate: event.target.value }))}
              />
            </label>
            <label className="toolbar-field">
              To
              <input
                type="date"
                value={customRange.endDate}
                onChange={(event) => setCustomRange((current) => ({ ...current, endDate: event.target.value }))}
              />
            </label>
          </div>
        ) : null}

        <div className="stats-grid report-stats">
          <StatCard label="Report Invoices" value={salesReport?.totalInvoices ?? 0} />
          <StatCard label="Report Sales" value={currency.format(salesReport?.totalSales ?? 0)} />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>Invoices</th>
                <th>Sales</th>
              </tr>
            </thead>
            <tbody>
              {salesReport?.entries?.map((entry) => (
                <tr key={entry.periodStart}>
                  <td>{entry.label}</td>
                  <td>{entry.totalInvoices}</td>
                  <td>{currency.format(entry.totalSales)}</td>
                </tr>
              ))}
              {!loading && (salesReport?.entries?.length ?? 0) === 0 ? (
                <tr><td colSpan="3" className="empty">No sales found for this report.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Alerts</p>
            <h2>Low stock products</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Current Stock</th>
                <th>Reorder Level</th>
              </tr>
            </thead>
            <tbody>
              {lowStockProducts.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.sku}</td>
                  <td>{product.stockQuantity}</td>
                  <td>{product.reorderLevel}</td>
                </tr>
              ))}
              {!loading && lowStockProducts.length === 0 ? (
                <tr><td colSpan="4" className="empty">No low stock alerts.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <article className="stat-card">
      <span>{label}</span>
      <small className="stat-divider">-</small>
      <strong>{value}</strong>
    </article>
  );
}

function buildSalesReport(invoices, period, customRange) {
  const periods = buildPeriods(period, customRange);

  const entries = periods.map((entry) => {
    const matchingInvoices = invoices.filter((invoice) => getPeriodStart(invoice.invoiceDate, period) === entry.periodStart);
    return {
      label: entry.label,
      periodStart: entry.periodStart,
      totalInvoices: matchingInvoices.length,
      totalSales: matchingInvoices.reduce((sum, invoice) => sum + Number(invoice.totalAmount || 0), 0)
    };
  });

  return {
    period,
    entries,
    totalInvoices: entries.reduce((sum, entry) => sum + entry.totalInvoices, 0),
    totalSales: entries.reduce((sum, entry) => sum + entry.totalSales, 0)
  };
}

function buildPeriods(period, customRange) {
  if (period === "custom") {
    return buildCustomPeriods(customRangeOrFallback(customRange));
  }

  const counts = {
    daily: 7,
    weekly: 8,
    monthly: 12,
    yearly: 5
  };
  const current = getCurrentPeriodStart(period);
  const periods = [];

  for (let index = counts[period] - 1; index >= 0; index -= 1) {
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

function getPeriodStart(value, period) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  switch (period) {
    case "custom":
      return formatDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    case "daily":
      return formatDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    case "weekly":
      return formatDateKey(shiftDate(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -getWeekdayIndex(date)));
    case "monthly":
      return formatDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
    case "yearly":
      return formatDateKey(new Date(date.getFullYear(), 0, 1));
    default:
      return formatDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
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

function customRangeOrFallback(customRange) {
  return customRange || {
    startDate: getDefaultCustomStartDate(),
    endDate: formatDateKey(new Date())
  };
}

function buildCustomPeriods(customRange) {
  const startDate = parseDateInput(customRange.startDate);
  const endDate = parseDateInput(customRange.endDate);

  if (!startDate || !endDate || startDate > endDate) {
    return [];
  }

  const periods = [];
  let current = startDate;

  while (current <= endDate) {
    periods.push({
      periodStart: formatDateKey(current),
      label: new Intl.DateTimeFormat("en-LK", {
        month: "short",
        day: "numeric",
        year: "numeric"
      }).format(current)
    });
    current = shiftDate(current, 1);
  }

  return periods;
}

function parseDateInput(value) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function getDefaultCustomStartDate() {
  return formatDateKey(shiftDate(new Date(), -29));
}
