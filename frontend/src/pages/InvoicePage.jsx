import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { downloadInvoiceDocument, printInvoiceDocument } from "../utils/printLayouts.js";

const currency = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 2
});

export function InvoicePage({ currentUser, products, invoices, onRefresh, onSuccess, onError, onConfirm, loading }) {
  const [invoiceForm, setInvoiceForm] = useState(() => buildInitialInvoiceForm(0));
  const [draftLine, setDraftLine] = useState({
    itemId: "",
    quantity: "1"
  });
  const [productSearch, setProductSearch] = useState("");
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [invoiceDraft, setInvoiceDraft] = useState([]);
  const isAdmin = currentUser?.role === "admin";
  const latestVatPercentage = getLatestVatPercentage(invoices);
  const isVatInvoice = isVatDocument(invoiceForm);
  const customerProfiles = getCustomerProfiles(invoices);
  const selectedProduct = useMemo(
    () => products.find((entry) => String(entry.id) === draftLine.itemId) || null,
    [products, draftLine.itemId]
  );
  const productSuggestions = useMemo(
    () => getProductSuggestions(products, productSearch),
    [products, productSearch]
  );

  useEffect(() => {
    if (selectedProduct) {
      const selectedLabel = getProductOptionLabel(selectedProduct);
      if (productSearch !== selectedLabel) {
        setProductSearch(selectedLabel);
      }
    }
  }, [products, draftLine.itemId, productSearch, selectedProduct]);

  useEffect(() => {
    setInvoiceForm((current) => {
      if (current.invoiceType !== "vat_invoice") {
        return current;
      }

      if (isAdmin && Number(current.vatPercentage) > 0) {
        return current;
      }

      const nextVatPercentage = latestVatPercentage > 0 ? String(latestVatPercentage) : "0";
      if (current.vatPercentage === nextVatPercentage) {
        return current;
      }

      return { ...current, vatPercentage: nextVatPercentage };
    });
  }, [isAdmin, latestVatPercentage]);

  function addLine() {
    const product = selectedProduct || findProductBySearchValue(products, productSearch);
    const quantity = Number(draftLine.quantity);

    if (!product || quantity <= 0) {
      if (!product) {
        onError(new Error("Select a product from the search results before adding it."));
      }
      return;
    }

    const usedQuantity = invoiceDraft
      .filter((line) => line.itemId === product.id)
      .reduce((sum, line) => sum + line.quantity, 0);

    if (usedQuantity + quantity > product.stockQuantity) {
      onError(new Error(`Only ${product.stockQuantity - usedQuantity} units available for ${product.name}.`));
      return;
    }

    setInvoiceDraft((current) => [
      ...current,
      {
        itemId: product.id,
        itemName: product.name,
        quantity,
        unitPrice: Number(product.discountedUnitPrice ?? product.unitPrice)
      }
    ]);
    setDraftLine((current) => ({ ...current, quantity: "1" }));
  }

  function handleProductSearchChange(event) {
    const value = event.target.value;
    const matchedProduct = findExactProductBySearchValue(products, value);

    setProductSearch(value);
    setIsProductDropdownOpen(true);
    setDraftLine((current) => ({
      ...current,
      itemId: matchedProduct ? matchedProduct.id.toString() : ""
    }));
  }

  function selectProduct(product) {
    setProductSearch(getProductOptionLabel(product));
    setIsProductDropdownOpen(false);
    setDraftLine((current) => ({
      ...current,
      itemId: product.id.toString()
    }));
  }

  function handleCustomerNameChange(event) {
    const customerName = event.target.value;
    const matchedProfile = findCustomerProfile(customerProfiles, customerName);

    setInvoiceForm((current) => ({
      ...current,
      customerName,
      ...(matchedProfile ? {
        customerCompany: matchedProfile.customerCompany,
        customerAddress: matchedProfile.customerAddress,
        customerTelNo: matchedProfile.customerTelNo,
        customerVatNo: matchedProfile.customerVatNo
      } : {})
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      await api.createInvoice({
        customerName: invoiceForm.customerName.trim(),
        customerCompany: invoiceForm.customerCompany.trim(),
        customerAddress: invoiceForm.customerAddress.trim(),
        customerTelNo: invoiceForm.customerTelNo.trim(),
        customerVatNo: invoiceForm.customerVatNo.trim(),
        invoiceDate: invoiceForm.invoiceDate,
        invoiceType: invoiceForm.invoiceType,
        vatPercentage: isVatInvoice ? Number(invoiceForm.vatPercentage || 0) : 0,
        lines: invoiceDraft.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity
        }))
      });
      setInvoiceForm(buildInitialInvoiceForm(latestVatPercentage));
      setInvoiceDraft([]);
      onSuccess("Invoice created.");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  async function handlePrint(invoiceId) {
    try {
      const invoice = await api.getInvoice(invoiceId);
      printInvoiceDocument(invoice);
    } catch (error) {
      onError(error);
    }
  }

  async function handleDownload(invoiceId) {
    try {
      const invoice = await api.getInvoice(invoiceId);
      await downloadInvoiceDocument(invoice);
    } catch (error) {
      onError(error);
    }
  }

  async function handleDelete(invoiceId) {
    try {
      await api.deleteInvoice(invoiceId);
      onSuccess("Invoice deleted.");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  function confirmDelete(invoice) {
    onConfirm({
      title: "Delete invoice?",
      message: `${invoice.invoiceNumber} will be removed. This will restore its sold stock. Delete any related credit notes first.`,
      confirmLabel: "Delete",
      onConfirm: () => handleDelete(invoice.id)
    });
  }

  const subtotal = invoiceDraft.reduce((sum, line) => sum + (line.quantity * line.unitPrice), 0);
  const vatPercentage = isVatInvoice ? Number(invoiceForm.vatPercentage || 0) : 0;
  const vatAmount = isVatInvoice ? subtotal * (vatPercentage / 100) : 0;
  const total = subtotal + vatAmount;
  const vatRequiresAdminSetup = isVatInvoice && !isAdmin && latestVatPercentage <= 0;
  const disableSubmit = invoiceDraft.length === 0 || (isVatInvoice && vatPercentage <= 0);

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Invoices</p>
            <h2>Create invoice</h2>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <label>
            Customer name
            <input
              list="customer-name-options"
              value={invoiceForm.customerName}
              onChange={handleCustomerNameChange}
              required
            />
          </label>
          <datalist id="customer-name-options">
            {customerProfiles.map((profile) => (
              <option key={profile.customerName} value={profile.customerName} />
            ))}
          </datalist>
          <label>
            Customer company
            <input value={invoiceForm.customerCompany} onChange={(event) => setInvoiceForm({ ...invoiceForm, customerCompany: event.target.value })} />
          </label>
          <label className="full-row">
            Customer address
            <input value={invoiceForm.customerAddress} onChange={(event) => setInvoiceForm({ ...invoiceForm, customerAddress: event.target.value })} />
          </label>
          <label>
            Customer Tel No
            <input value={invoiceForm.customerTelNo} onChange={(event) => setInvoiceForm({ ...invoiceForm, customerTelNo: event.target.value })} />
          </label>
          <label>
            Customer VAT No
            <input value={invoiceForm.customerVatNo} onChange={(event) => setInvoiceForm({ ...invoiceForm, customerVatNo: event.target.value })} />
          </label>
          <label>
            Invoice date
            <input type="date" value={invoiceForm.invoiceDate} onChange={(event) => setInvoiceForm({ ...invoiceForm, invoiceDate: event.target.value })} required />
          </label>
          <label>
            Document type
            <select
              value={invoiceForm.invoiceType}
              onChange={(event) => {
                const nextType = event.target.value;
                setInvoiceForm((current) => ({
                  ...current,
                  invoiceType: nextType,
                  vatPercentage: nextType === "vat_invoice" ? (current.vatPercentage || String(latestVatPercentage || 0)) : "0"
                }));
              }}
            >
              <option value="invoice">Invoice</option>
              <option value="vat_invoice">VAT Invoice</option>
            </select>
          </label>
          {isVatInvoice ? (
            <label>
              VAT percentage
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={invoiceForm.vatPercentage}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, vatPercentage: event.target.value })}
                disabled={!isAdmin}
                required
              />
            </label>
          ) : null}
          <label className="full-row">
            Product
            <div className="product-search">
              <input
                value={productSearch}
                onChange={handleProductSearchChange}
                onFocus={() => setIsProductDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setIsProductDropdownOpen(false), 120)}
                placeholder="Type product name or SKU"
                autoComplete="off"
              />
              {isProductDropdownOpen && productSearch.trim() ? (
                <div className="product-search-dropdown">
                  {productSuggestions.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      className="product-search-option"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectProduct(product)}
                    >
                      <span>{product.name}</span>
                      <small>{product.sku} - {product.stockQuantity} in stock</small>
                    </button>
                  ))}
                  {productSuggestions.length === 0 ? (
                    <div className="product-search-empty">No products found.</div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </label>
          <label>
            Quantity
            <input type="number" min="1" step="1" value={draftLine.quantity} onChange={(event) => setDraftLine({ ...draftLine, quantity: event.target.value })} />
          </label>
          <div className="form-actions">
            <button type="button" onClick={addLine}>Add Product</button>
          </div>

          <div className="table-wrap full-row">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {invoiceDraft.map((line, index) => (
                  <tr key={`${line.itemId}-${index}`}>
                    <td>{line.itemName}</td>
                    <td>{line.quantity}</td>
                    <td>{currency.format(line.unitPrice)}</td>
                    <td>{currency.format(line.quantity * line.unitPrice)}</td>
                    <td>
                      <button type="button" className="ghost small" onClick={() => setInvoiceDraft((current) => current.filter((_, lineIndex) => lineIndex !== index))}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {invoiceDraft.length === 0 ? (
                  <tr><td colSpan="5" className="empty">No products added to invoice.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="summary-card full-row">
            <span>{isVatInvoice ? "Subtotal" : "Total Amount"}</span>
            <strong>{currency.format(subtotal)}</strong>
          </div>
          {isVatInvoice ? (
            <div className="summary-card full-row">
              <span>VAT ({vatPercentage.toFixed(2)}%)</span>
              <strong>{currency.format(vatAmount)}</strong>
            </div>
          ) : null}
          {isVatInvoice ? (
            <div className="summary-card full-row">
              <span>Grand Total</span>
              <strong>{currency.format(total)}</strong>
            </div>
          ) : null}
          {isVatInvoice && !isAdmin ? (
            <p className="helper-text full-row">
              {vatRequiresAdminSetup
                ? "An admin must set the VAT percentage before an employee can create a VAT invoice."
                : `VAT percentage is locked for employees and uses the latest admin-set rate of ${vatPercentage.toFixed(2)}%.`}
            </p>
          ) : null}

          <div className="form-actions full-row">
            <button type="submit" disabled={disableSubmit}>{isVatInvoice ? "Create VAT Invoice" : "Create Invoice"}</button>
            <button type="button" className="ghost" onClick={() => setInvoiceDraft([])}>Clear</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Invoice List</p>
            <h2>Recent invoices</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Total</th>
                <th>VAT %</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.invoiceNumber}</td>
                  <td>{isVatDocument(invoice) ? "VAT Invoice" : "Invoice"}</td>
                  <td>{invoice.customerName}</td>
                  <td>{invoice.invoiceDate}</td>
                  <td>{currency.format(invoice.totalAmount)}</td>
                  <td>{isVatDocument(invoice) ? `${Number(invoice.vatPercentage || 0).toFixed(2)}%` : "-"}</td>
                  <td className="actions-cell">
                    {isAdmin ? (
                      <button type="button" className="ghost small danger-button" onClick={() => confirmDelete(invoice)}>
                        Delete
                      </button>
                    ) : null}
                    <button type="button" className="ghost small" onClick={() => handleDownload(invoice.id)}>
                      Download
                    </button>
                    <button type="button" className="ghost small" onClick={() => handlePrint(invoice.id)}>
                      Print
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && invoices.length === 0 ? (
                <tr><td colSpan="7" className="empty">No invoices found.</td></tr>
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

function buildInitialInvoiceForm(latestVatPercentage) {
  return {
    customerName: "",
    customerCompany: "",
    customerAddress: "",
    customerTelNo: "",
    customerVatNo: "",
    invoiceDate: todayString(),
    invoiceType: "invoice",
    vatPercentage: String(latestVatPercentage || 0)
  };
}

function getLatestVatPercentage(invoices) {
  const latestVatInvoice = invoices.find((invoice) => isVatDocument(invoice));
  return Number(latestVatInvoice?.vatPercentage || 0);
}

function getCustomerProfiles(invoices) {
  const profiles = [];
  const seenNames = new Set();

  invoices.forEach((invoice) => {
    const customerName = String(invoice.customerName || "").trim();
    if (!customerName) {
      return;
    }

    const normalizedName = customerName.toLowerCase();
    if (seenNames.has(normalizedName)) {
      return;
    }

    seenNames.add(normalizedName);
    profiles.push({
      customerName,
      customerCompany: String(invoice.customerCompany || "").trim(),
      customerAddress: String(invoice.customerAddress || "").trim(),
      customerTelNo: String(invoice.customerTelNo || "").trim(),
      customerVatNo: String(invoice.customerVatNo || "").trim()
    });
  });

  return profiles;
}

function findCustomerProfile(customerProfiles, customerName) {
  const normalizedName = String(customerName || "").trim().toLowerCase();
  if (!normalizedName) {
    return null;
  }

  return customerProfiles.find((profile) => profile.customerName.toLowerCase() === normalizedName) || null;
}

function getProductOptionLabel(product) {
  return `${product.name} - ${product.sku} (${product.stockQuantity} in stock)`;
}

function getProductSuggestions(products, searchValue) {
  const query = String(searchValue || "").trim().toLowerCase();
  if (!query) {
    return [];
  }

  return products
    .filter((product) => {
      const name = String(product.name || "").toLowerCase();
      const sku = String(product.sku || "").toLowerCase();

      return name.includes(query) || sku.includes(query);
    })
    .slice(0, 8);
}

function findProductBySearchValue(products, searchValue) {
  const exactMatch = findExactProductBySearchValue(products, searchValue);
  if (exactMatch) {
    return exactMatch;
  }

  const query = String(searchValue || "").trim().toLowerCase();
  if (!query) {
    return null;
  }

  const partialMatches = products.filter((product) => {
    const name = String(product.name || "").toLowerCase();
    const sku = String(product.sku || "").toLowerCase();

    return name.includes(query) || sku.includes(query);
  });

  return partialMatches.length === 1 ? partialMatches[0] : null;
}

function findExactProductBySearchValue(products, searchValue) {
  const query = String(searchValue || "").trim().toLowerCase();
  if (!query) {
    return null;
  }

  return products.find((product) => {
    const name = String(product.name || "").trim().toLowerCase();
    const sku = String(product.sku || "").trim().toLowerCase();
    const optionLabel = getProductOptionLabel(product).toLowerCase();

    return query === name || query === sku || query === optionLabel;
  }) || null;
}

function isVatDocument(invoice) {
  return invoice?.invoiceType === "vat_invoice" || Number(invoice?.vatPercentage || 0) > 0;
}
