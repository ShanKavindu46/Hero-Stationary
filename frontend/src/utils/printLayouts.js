const currency = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 2
});

export function printInvoiceDocument(invoice) {
  const html = buildInvoiceHtml(invoice);

  openPrintWindow(html);
}

export function printCreditNoteDocument(creditNote) {
  const html = buildCreditNoteHtml(creditNote);

  openPrintWindow(html);
}

export async function downloadInvoiceDocument(invoice) {
  await downloadHtmlAsPdf(buildInvoiceHtml(invoice), `${invoice.invoiceNumber}.pdf`);
}

export async function downloadCreditNoteDocument(creditNote) {
  await downloadHtmlAsPdf(buildCreditNoteHtml(creditNote), `${creditNote.creditNoteNumber}.pdf`);
}

function openPrintWindow(html) {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    throw new Error("Unable to open print window. Please allow pop-ups for this app.");
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function buildInvoiceHtml(invoice) {
  const vatInvoice = isVatInvoice(invoice);
  if (vatInvoice) {
    return buildVatInvoiceHtml(invoice);
  }

  const logoUrl = new URL("../assets/hero-logo.jpeg", import.meta.url).href;
  const invoiceTypeLabel = vatInvoice ? "VAT Invoice" : "Invoice";
  const subtotalAmount = Number(invoice.subtotalAmount ?? inferSubtotal(invoice));
  const vatPercentage = Number(invoice.vatPercentage || 0);
  const vatAmount = Number(invoice.vatAmount ?? (subtotalAmount * (vatPercentage / 100)));
  const grandTotal = Number(invoice.totalAmount || 0);
  const rows = invoice.lines.map((line) => `
    <tr>
      <td>${escapeHtml(line.itemName)}</td>
      <td>${line.quantity}</td>
      <td>${escapeHtml(formatDiscount(line.discountPercentage))}</td>
      <td>${currency.format(Number(line.originalUnitPrice ?? line.unitPrice))}</td>
      <td>${currency.format(Number(line.lineTotal))}</td>
    </tr>
  `).join("");

  return `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(invoice.invoiceNumber)} - Hero Stationary</title>
        ${baseStyles()}
      </head>
      <body>
        <section class="sheet">
          <header class="sheet-header">
            <div>
              <img src="${logoUrl}" alt="Hero Stationers" class="print-logo" />
              <p class="document-type">${escapeHtml(invoiceTypeLabel)}</p>
            </div>
            <div class="meta">
              <p><strong>Invoice ID:</strong> ${escapeHtml(invoice.invoiceNumber)}</p>
              <p><strong>Date:</strong> ${escapeHtml(formatDate(invoice.invoiceDate))}</p>
              <p><strong>Customer:</strong> ${escapeHtml(invoice.customerName)}</p>
            </div>
          </header>

          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Discount</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>

          <footer class="total-box">
            <div class="total-stack">
              <span>Subtotal</span>
              <strong>${currency.format(subtotalAmount)}</strong>
            </div>
            ${vatInvoice ? `
              <div class="total-stack">
                <span>VAT (${vatPercentage.toFixed(2)}%)</span>
                <strong>${currency.format(vatAmount)}</strong>
              </div>
            ` : ""}
            <div class="total-stack">
              <span>Grand Total</span>
              <strong>${currency.format(grandTotal)}</strong>
            </div>
          </footer>
        </section>
      </body>
    </html>
  `;
}

function buildVatInvoiceHtml(invoice) {
  const logoUrl = new URL("../assets/hero-logo.jpeg", import.meta.url).href;
  const kangarooLogoUrl = new URL("../../../Company Logos/Kangaroo logo.png", import.meta.url).href;
  const hpLogoUrl = new URL("../../../Company Logos/hp logo.png", import.meta.url).href;
  const epsonLogoUrl = new URL("../../../Company Logos/Epson logo.png", import.meta.url).href;
  const dingliLogoUrl = new URL("../../../Company Logos/Dingli logo.png", import.meta.url).href;
  const doubleALogoUrl = new URL("../../../Company Logos/download.png", import.meta.url).href;
  const subtotalAmount = Number(invoice.subtotalAmount ?? inferSubtotal(invoice));
  const vatPercentage = Number(invoice.vatPercentage || 0);
  const vatAmount = Number(invoice.vatAmount ?? (subtotalAmount * (vatPercentage / 100)));
  const grandTotal = Number(invoice.totalAmount || 0);
  const amountInWords = `${numberToWords(Math.round(grandTotal))} rupees only`;
  const customerCompany = String(invoice.customerCompany || "").trim();
  const customerAddress = String(invoice.customerAddress || "").trim();
  const customerTelNo = String(invoice.customerTelNo || "").trim();
  const customerVatNo = String(invoice.customerVatNo || "").trim();
  const rows = invoice.lines.map((line, index) => `
    <tr>
      <td class="center">${index + 1}</td>
      <td>${escapeHtml(line.itemName)}</td>
      <td class="center">${line.quantity}</td>
      <td class="right">${currency.format(Number(line.originalUnitPrice ?? line.unitPrice))}</td>
      <td class="right">${currency.format(Number(line.lineTotal))}</td>
    </tr>
  `).join("");

  return `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(invoice.invoiceNumber)} - Hero Stationary Tax Invoice</title>
        ${vatInvoiceStyles()}
      </head>
      <body>
        <section class="sheet vat-sheet">
          <div class="vat-watermark">
            <img src="${logoUrl}" alt="" />
          </div>

          <header class="vat-header">
            <div class="brand-block">
              <img src="${logoUrl}" alt="Hero Stationary" class="brand-logo" />
              <p class="brand-name">HERO STATIONERS(Pvt) Ltd</p>
            </div>
            <div class="company-card">
              <p>No.8 , De Vos Avenue , Colombo 4.</p>
              <p>Tel: 077 449 6639</p>
              <p>Email: herostationers865@gmail.com</p>
            </div>
          </header>

          <div class="top-rule"></div>

          <h1 class="vat-title">TAX INVOICE</h1>

          <section class="meta-layout">
            <div class="meta-left">
              <p><strong>INVOICE DATE:</strong> ${escapeHtml(formatDate(invoice.invoiceDate))}</p>
              <p><strong>SUPPLIER:</strong> Hero Stationers (Pvt) Ltd</p>
              <p><strong>SUPPLIER VAT NO:</strong> 102893590-7000</p>
              <p><strong>SUPPLIER ADDRESS:</strong> No.8 , De Vos Avenue , Colombo 4</p>
              <p><strong>TEL:</strong> 0774496639</p>
            </div>
            <div class="meta-right">
              <div class="meta-field">
                <p class="meta-label">INVOICE NO :</p>
                <p class="meta-value">${escapeHtml(invoice.invoiceNumber)}</p>
              </div>
              <div class="meta-field">
                <p class="meta-label">CUSTOMER</p>
                <p class="meta-value">${escapeHtml(customerCompany || invoice.customerName)}</p>
              </div>
              <div class="meta-field">
                <p class="meta-label">CUSTOMER VAT NO</p>
                <p class="meta-value">${escapeHtml(customerVatNo)}</p>
              </div>
              <div class="meta-field">
                <p class="meta-label">CUSTOMER ADDRESS</p>
                <p class="meta-value">${escapeHtml(customerAddress)}</p>
              </div>
              <div class="meta-field">
                <p class="meta-label">CUSTOMER TEL NO</p>
                <p class="meta-value">${escapeHtml(customerTelNo)}</p>
              </div>
            </div>
          </section>

          <table class="vat-table">
            <thead>
              <tr>
                <th>#</th>
                <th>PRODUCT</th>
                <th>QTY</th>
                <th>RATE</th>
                <th>VALUE</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>

          <table class="totals-table">
            <tbody>
              <tr>
                <td class="label">SUB TOTAL</td>
                <td class="amount">${currency.format(subtotalAmount)}</td>
              </tr>
              <tr>
                <td class="label">VAT (${escapeHtml(formatDiscount(vatPercentage))})</td>
                <td class="amount">${currency.format(vatAmount)}</td>
              </tr>
              <tr>
                <td class="label">NET TOTAL</td>
                <td class="amount">${currency.format(grandTotal)}</td>
              </tr>
            </tbody>
          </table>

          <div class="amount-words">
            <strong>AMOUNT IN WORDS:</strong> ${escapeHtml(capitalizeWords(amountInWords))}
          </div>

          <div class="terms">
            Please write all cheques in favour of Hero Stationers (Pvt) Ltd and cross A/C Payee Only. 30 days credit.
          </div>

          <section class="signature-grid">
            <div class="signature-box">
              <div class="signature-line"></div>
              <p>Customer Signature</p>
            </div>
            <div class="signature-box">
              <div class="signature-line"></div>
              <p>Checked By</p>
            </div>
            <div class="signature-box">
              <div class="signature-line"></div>
              <p>Authorized Signature</p>
            </div>
          </section>

          <footer class="brand-strip">
            <img src="${doubleALogoUrl}" alt="Double A" />
            <img src="${kangarooLogoUrl}" alt="Kangaroo" />
            <img src="${dingliLogoUrl}" alt="Dingli" />
            <img src="${hpLogoUrl}" alt="HP" />
            <img src="${epsonLogoUrl}" alt="Epson" />
          </footer>
        </section>
      </body>
    </html>
  `;
}

function buildCreditNoteHtml(creditNote) {
  const logoUrl = new URL("../assets/hero-logo.jpeg", import.meta.url).href;
  const rows = creditNote.lines.map((line) => `
    <tr>
      <td>${escapeHtml(line.itemName)}</td>
      <td>${line.quantity}</td>
      <td>${currency.format(Number(line.unitPrice))}</td>
      <td>${currency.format(Number(line.lineTotal))}</td>
    </tr>
  `).join("");

  return `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(creditNote.creditNoteNumber)} - Hero Stationary</title>
        ${baseStyles()}
      </head>
      <body>
        <section class="sheet">
          <header class="sheet-header">
            <div>
              <img src="${logoUrl}" alt="Hero Stationers" class="print-logo" />
              <p class="document-type">Credit Note</p>
            </div>
            <div class="meta">
              <p><strong>Credit Note ID:</strong> ${escapeHtml(creditNote.creditNoteNumber)}</p>
              <p><strong>Reference Invoice ID:</strong> ${escapeHtml(creditNote.invoiceNumber)}</p>
              <p><strong>Date:</strong> ${escapeHtml(formatDate(creditNote.creditDate))}</p>
              <p><strong>Customer:</strong> ${escapeHtml(creditNote.customerName)}</p>
            </div>
          </header>

          <div class="reason-box">
            <strong>Reason:</strong> ${escapeHtml(creditNote.reason || "Return")}
          </div>

          <table>
            <thead>
              <tr>
                <th>Returned Item</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Adjusted Amount</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>

          <footer class="total-box">
            <span>Adjusted Amount</span>
            <strong>${currency.format(Number(creditNote.totalAmount))}</strong>
          </footer>
        </section>
      </body>
    </html>
  `;
}

async function downloadHtmlAsPdf(html, fileName) {
  const iframe = createRenderFrame(html);

  try {
    await waitForFrameLoad(iframe);
    const frameWindow = iframe.contentWindow;
    const frameDocument = iframe.contentDocument;

    if (!frameWindow || !frameDocument) {
      throw new Error("Unable to prepare PDF preview.");
    }

    await waitForImages(frameDocument);

    const sheet = frameDocument.querySelector(".sheet");
    if (!sheet) {
      throw new Error("Unable to render PDF content.");
    }

    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import("html2canvas"),
      import("jspdf")
    ]);

    const canvas = await html2canvas(sheet, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      windowWidth: Math.ceil(sheet.scrollWidth),
      windowHeight: Math.ceil(sheet.scrollHeight)
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4"
    });

    addCanvasToPdf(pdf, canvas);
    pdf.save(fileName);
  } finally {
    iframe.remove();
  }
}

function createRenderFrame(html) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "900px";
  iframe.style.height = "1200px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return iframe;
}

function waitForFrameLoad(iframe) {
  return new Promise((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Unable to load PDF preview."));
    };
    const cleanup = () => {
      iframe.removeEventListener("load", onLoad);
      iframe.removeEventListener("error", onError);
    };

    iframe.addEventListener("load", onLoad);
    iframe.addEventListener("error", onError);
  });
}

async function waitForImages(frameDocument) {
  const images = Array.from(frameDocument.images);
  await Promise.all(images.map((image) => {
    if (image.complete) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    });
  }));
}

function addCanvasToPdf(pdf, canvas) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imageWidth = pageWidth;
  const imageHeight = (canvas.height * imageWidth) / canvas.width;

  if (imageHeight <= pageHeight) {
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, imageWidth, imageHeight);
    return;
  }

  const pageCanvasHeight = Math.floor((pageHeight * canvas.width) / pageWidth);
  let renderedHeight = 0;
  let pageIndex = 0;

  while (renderedHeight < canvas.height) {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    const sliceHeight = Math.min(pageCanvasHeight, canvas.height - renderedHeight);
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    const context = pageCanvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to render PDF page.");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(
      canvas,
      0,
      renderedHeight,
      canvas.width,
      sliceHeight,
      0,
      0,
      pageCanvas.width,
      pageCanvas.height
    );

    const sliceRenderHeight = (sliceHeight * imageWidth) / canvas.width;
    pdf.addImage(pageCanvas.toDataURL("image/png"), "PNG", 0, 0, imageWidth, sliceRenderHeight);
    renderedHeight += sliceHeight;
    pageIndex += 1;
  }
}

function baseStyles() {
  return `
    <style>
      body {
        font-family: Arial, sans-serif;
        margin: 0;
        background: #f4f4f4;
        color: #1f2933;
      }
      .sheet {
        width: 760px;
        margin: 24px auto;
        background: #fff;
        padding: 32px;
        box-sizing: border-box;
      }
      .sheet-header {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        margin-bottom: 24px;
        align-items: flex-start;
      }
      .print-logo {
        display: block;
        width: 220px;
        max-width: 100%;
        height: auto;
        margin-bottom: 8px;
      }
      p {
        margin: 0 0 8px;
      }
      .document-type {
        color: #52606d;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        font-size: 12px;
      }
      .meta {
        text-align: right;
      }
      .reason-box {
        margin-bottom: 18px;
        padding: 12px 14px;
        background: #f8fafb;
        border: 1px solid #d9e2ec;
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      th, td {
        border: 1px solid #d9e2ec;
        padding: 10px 12px;
        text-align: left;
      }
      th {
        background: #f8fafb;
      }
      .total-box {
        margin-top: 18px;
        display: grid;
        gap: 12px;
        padding: 16px 18px;
        background: #edf6fb;
        font-size: 18px;
      }
      .total-stack {
        display: flex;
        justify-content: space-between;
        gap: 24px;
      }
      @media print {
        body {
          background: #fff;
        }
        .sheet {
          margin: 0;
          width: auto;
          padding: 0;
        }
      }
    </style>
  `;
}

function vatInvoiceStyles() {
  return `
    <style>
      :root {
        --ink: #17212b;
        --line: #1f1f1f;
        --accent: #4e81bd;
        --panel: #ececec;
      }
      * {
        box-sizing: border-box;
      }
      body {
        font-family: Arial, sans-serif;
        margin: 0;
        background: #f3f4f6;
        color: var(--ink);
      }
      .vat-sheet {
        position: relative;
        width: 760px;
        margin: 24px auto;
        background: #fff;
        padding: 34px 36px 28px;
        overflow: hidden;
        min-height: 1040px;
        display: flex;
        flex-direction: column;
      }
      .vat-watermark {
        position: absolute;
        inset: 120px 0 auto 0;
        display: flex;
        justify-content: center;
        pointer-events: none;
        opacity: 0.08;
      }
      .vat-watermark img {
        width: 320px;
        height: auto;
      }
      .vat-header {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        align-items: center;
      }
      .brand-block {
        width: 240px;
      }
      .brand-logo {
        width: 200px;
        height: auto;
        display: block;
      }
      .brand-name {
        margin: 6px 0 0;
        font-size: 16px;
        font-weight: 700;
        letter-spacing: 0.01em;
        white-space: nowrap;
      }
      .company-card {
        flex: 1;
        background: #fff;
        padding: 8px 10px;
        font-size: 13px;
        line-height: 1.35;
        text-align: right;
      }
      .company-card p,
      .meta-left p,
      .meta-right p,
      .signature-box p {
        margin: 0;
      }
      .top-rule {
        margin-top: 10px;
        border-top: 3px solid var(--accent);
      }
      .vat-title {
        margin: 18px 0 16px;
        text-align: center;
        font-size: 28px;
        letter-spacing: 0.08em;
      }
      .meta-layout {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        margin-bottom: 18px;
      }
      .meta-left {
        min-width: 250px;
        display: grid;
        gap: 12px;
        font-size: 14px;
      }
      .meta-right {
        width: 240px;
        display: grid;
        gap: 10px;
        background: var(--panel);
        padding: 14px 16px;
        font-size: 14px;
      }
      .meta-field {
        display: grid;
        gap: 2px;
      }
      .meta-label {
        font-weight: 700;
      }
      .meta-value {
        min-height: 16px;
        word-break: break-word;
      }
      .vat-table,
      .totals-table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
      }
      .vat-table th,
      .vat-table td,
      .totals-table td {
        border: 1px solid var(--line);
        padding: 8px 10px;
        font-size: 13px;
        vertical-align: top;
      }
      .vat-table th {
        text-align: left;
        font-weight: 700;
      }
      .vat-table th:nth-child(1),
      .vat-table td:nth-child(1) {
        width: 46px;
      }
      .vat-table th:nth-child(3),
      .vat-table td:nth-child(3) {
        width: 78px;
      }
      .vat-table th:nth-child(4),
      .vat-table td:nth-child(4),
      .vat-table th:nth-child(5),
      .vat-table td:nth-child(5) {
        width: 120px;
      }
      .center {
        text-align: center;
      }
      .right,
      .amount {
        text-align: right;
      }
      .totals-table {
        margin-top: -1px;
      }
      .totals-table .label {
        width: calc(100% - 120px);
        text-align: right;
        font-weight: 700;
      }
      .amount-words {
        margin-top: 16px;
        font-size: 14px;
      }
      .terms {
        margin-top: 22px;
        font-size: 13px;
      }
      .signature-grid,
      .brand-strip {
        flex-shrink: 0;
      }
      .signature-grid {
        margin-top: auto;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 22px;
        padding-top: 46px;
      }
      .signature-line {
        border-top: 2px dotted #555;
        margin-bottom: 8px;
        height: 1px;
      }
      .signature-box p {
        font-size: 13px;
      }
      .brand-strip {
        margin-top: 24px;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
      }
      .brand-strip img {
        max-height: 42px;
        width: auto;
        object-fit: contain;
      }
      @media print {
        body {
          background: #fff;
        }
        .vat-sheet {
          margin: 0;
          width: auto;
        }
      }
    </style>
  `;
}

function formatDate(value) {
  if (!value) {
    return "";
  }

  return new Intl.DateTimeFormat("en-LK", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}

function formatDiscount(value) {
  const amount = Number(value || 0);
  return `${amount.toFixed(2)}%`;
}

function isVatInvoice(invoice) {
  return invoice?.invoiceType === "vat_invoice" || Number(invoice?.vatPercentage || 0) > 0 || Number(invoice?.vatAmount || 0) > 0;
}

function inferSubtotal(invoice) {
  const totalAmount = Number(invoice?.totalAmount || 0);
  const vatPercentage = Number(invoice?.vatPercentage || 0);

  if (vatPercentage <= 0) {
    return totalAmount;
  }

  return totalAmount / (1 + (vatPercentage / 100));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function numberToWords(value) {
  const number = Number(value || 0);
  if (!Number.isFinite(number) || number < 0) {
    return "zero";
  }

  if (number === 0) {
    return "zero";
  }

  const ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

  function belowThousand(n) {
    const parts = [];
    if (n >= 100) {
      parts.push(`${ones[Math.floor(n / 100)]} hundred`);
      n %= 100;
    }
    if (n >= 20) {
      const tenValue = Math.floor(n / 10);
      const oneValue = n % 10;
      parts.push(oneValue ? `${tens[tenValue]} ${ones[oneValue]}` : tens[tenValue]);
      return parts.join(" ");
    }
    if (n >= 10) {
      parts.push(teens[n - 10]);
      return parts.join(" ");
    }
    if (n > 0) {
      parts.push(ones[n]);
    }
    return parts.join(" ");
  }

  const groups = [
    { value: 10000000, label: "crore" },
    { value: 100000, label: "lakh" },
    { value: 1000, label: "thousand" }
  ];

  let remainder = Math.floor(number);
  const parts = [];

  for (const group of groups) {
    if (remainder >= group.value) {
      const segment = Math.floor(remainder / group.value);
      parts.push(`${belowThousand(segment)} ${group.label}`);
      remainder %= group.value;
    }
  }

  if (remainder > 0) {
    parts.push(belowThousand(remainder));
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function capitalizeWords(value) {
  return String(value ?? "").replace(/\b\w/g, (match) => match.toUpperCase());
}
