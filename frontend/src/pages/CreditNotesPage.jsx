import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { downloadCreditNoteDocument, printCreditNoteDocument } from "../utils/printLayouts.js";

const currency = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 2
});

export function CreditNotesPage({ currentUser, invoices, creditNotes, onRefresh, onSuccess, onError, onConfirm, loading }) {
  const [form, setForm] = useState({
    invoiceId: "",
    creditDate: todayString(),
    reason: ""
  });
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [isInvoiceDropdownOpen, setIsInvoiceDropdownOpen] = useState(false);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [quantities, setQuantities] = useState({});
  const isAdmin = currentUser?.role === "admin";
  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => String(invoice.id) === form.invoiceId) || null,
    [invoices, form.invoiceId]
  );
  const invoiceSuggestions = useMemo(
    () => getInvoiceSuggestions(invoices, invoiceSearch),
    [invoices, invoiceSearch]
  );

  useEffect(() => {
    if (selectedInvoice) {
      const selectedLabel = getInvoiceOptionLabel(selectedInvoice);
      if (invoiceSearch !== selectedLabel) {
        setInvoiceSearch(selectedLabel);
      }
    }
  }, [invoiceSearch, selectedInvoice]);

  useEffect(() => {
    if (!form.invoiceId) {
      setInvoiceDetails(null);
      setQuantities({});
      return;
    }

    api.getInvoice(form.invoiceId)
      .then((data) => {
        setInvoiceDetails(data);
        const next = {};
        data.lines.forEach((line) => {
          next[line.itemId] = 0;
        });
        setQuantities(next);
      })
      .catch(onError);
  }, [form.invoiceId]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.invoiceId) {
      onError(new Error("Select an invoice from the search results before creating a credit note."));
      return;
    }

    const lines = Object.entries(quantities)
      .map(([itemId, quantity]) => ({ itemId: Number(itemId), quantity: Number(quantity) }))
      .filter((line) => line.quantity > 0);

    try {
      await api.createCreditNote({
        invoiceId: Number(form.invoiceId),
        creditDate: form.creditDate,
        reason: form.reason.trim(),
        lines
      });
      setForm((current) => ({ ...current, creditDate: todayString(), reason: "" }));
      setQuantities({});
      onSuccess("Credit note created.");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  async function handlePrint(creditNoteId) {
    try {
      const creditNote = await api.getCreditNote(creditNoteId);
      printCreditNoteDocument(creditNote);
    } catch (error) {
      onError(error);
    }
  }

  async function handleDownload(creditNoteId) {
    try {
      const creditNote = await api.getCreditNote(creditNoteId);
      await downloadCreditNoteDocument(creditNote);
    } catch (error) {
      onError(error);
    }
  }

  async function handleDelete(creditNoteId) {
    try {
      await api.deleteCreditNote(creditNoteId);
      onSuccess("Credit note deleted.");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  function confirmDelete(note) {
    onConfirm({
      title: "Delete credit note?",
      message: `${note.creditNoteNumber} will be removed. This will deduct the returned stock from inventory.`,
      confirmLabel: "Delete",
      onConfirm: () => handleDelete(note.id)
    });
  }

  function handleInvoiceSearchChange(event) {
    const value = event.target.value;
    const matchedInvoice = findExactInvoiceBySearchValue(invoices, value);

    setInvoiceSearch(value);
    setIsInvoiceDropdownOpen(true);
    setForm((current) => ({
      ...current,
      invoiceId: matchedInvoice ? matchedInvoice.id.toString() : ""
    }));
  }

  function selectInvoice(invoice) {
    setInvoiceSearch(getInvoiceOptionLabel(invoice));
    setIsInvoiceDropdownOpen(false);
    setForm((current) => ({
      ...current,
      invoiceId: invoice.id.toString()
    }));
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Credit Notes</p>
            <h2>Create return note</h2>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <label>
            Invoice
            <div className="product-search">
              <input
                value={invoiceSearch}
                onChange={handleInvoiceSearchChange}
                onFocus={() => setIsInvoiceDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setIsInvoiceDropdownOpen(false), 120)}
                placeholder="Type invoice number or customer"
                autoComplete="off"
                required
              />
              {isInvoiceDropdownOpen && invoiceSearch.trim() ? (
                <div className="product-search-dropdown">
                  {invoiceSuggestions.map((invoice) => (
                    <button
                      key={invoice.id}
                      type="button"
                      className="product-search-option"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectInvoice(invoice)}
                    >
                      <span>{invoice.invoiceNumber}</span>
                      <small>{invoice.customerName} - {invoice.invoiceDate}</small>
                    </button>
                  ))}
                  {invoiceSuggestions.length === 0 ? (
                    <div className="product-search-empty">No invoices found.</div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            Credit date
            <input type="date" value={form.creditDate} onChange={(event) => setForm({ ...form, creditDate: event.target.value })} required />
          </label>
          <label className="full-row">
            Reason
            <input value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
          </label>

          <div className="table-wrap full-row">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Sold Qty</th>
                  <th>Return Qty</th>
                </tr>
              </thead>
              <tbody>
                {invoiceDetails?.lines?.map((line) => (
                  <tr key={line.itemId}>
                    <td>{line.itemName}</td>
                    <td>{line.quantity}</td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max={line.quantity}
                        step="1"
                        value={quantities[line.itemId] ?? 0}
                        onChange={(event) => setQuantities((current) => ({
                          ...current,
                          [line.itemId]: event.target.value
                        }))}
                      />
                    </td>
                  </tr>
                ))}
                {!invoiceDetails ? (
                  <tr><td colSpan="3" className="empty">Select an invoice to begin.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="form-actions full-row">
            <button type="submit">Create Credit Note</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">History</p>
            <h2>Recent credit notes</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Credit Note</th>
                <th>Invoice</th>
                <th>Date</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {creditNotes.map((note) => (
                <tr key={note.id}>
                  <td>{note.creditNoteNumber}</td>
                  <td>{note.invoiceNumber}</td>
                  <td>{note.creditDate}</td>
                  <td>{currency.format(note.totalAmount)}</td>
                  <td className="actions-cell">
                    {isAdmin ? (
                      <button type="button" className="ghost small danger-button" onClick={() => confirmDelete(note)}>
                        Delete
                      </button>
                    ) : null}
                    <button type="button" className="ghost small" onClick={() => handleDownload(note.id)}>
                      Download
                    </button>
                    <button type="button" className="ghost small" onClick={() => handlePrint(note.id)}>
                      Print
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && creditNotes.length === 0 ? (
                <tr><td colSpan="5" className="empty">No credit notes found.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function todayString() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function getInvoiceOptionLabel(invoice) {
  return `${invoice.invoiceNumber} - ${invoice.customerName} (${invoice.invoiceDate})`;
}

function getInvoiceSuggestions(invoices, searchValue) {
  const query = String(searchValue || "").trim().toLowerCase();
  if (!query) {
    return [];
  }

  return invoices
    .filter((invoice) => {
      const invoiceNumber = String(invoice.invoiceNumber || "").toLowerCase();
      const customerName = String(invoice.customerName || "").toLowerCase();
      const invoiceDate = String(invoice.invoiceDate || "").toLowerCase();
      const optionLabel = getInvoiceOptionLabel(invoice).toLowerCase();

      return (
        invoiceNumber.includes(query) ||
        customerName.includes(query) ||
        invoiceDate.includes(query) ||
        optionLabel.includes(query)
      );
    })
    .slice(0, 8);
}

function findExactInvoiceBySearchValue(invoices, searchValue) {
  const query = String(searchValue || "").trim().toLowerCase();
  if (!query) {
    return null;
  }

  return invoices.find((invoice) => {
    const invoiceNumber = String(invoice.invoiceNumber || "").trim().toLowerCase();
    const optionLabel = getInvoiceOptionLabel(invoice).toLowerCase();

    return query === invoiceNumber || query === optionLabel;
  }) || null;
}
