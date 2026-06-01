import React, { useEffect, useMemo, useState } from "react";
import { api, setAuthToken } from "./api.js";
import heroLogo from "./assets/hero-logo.jpeg";
import { CreditNotesPage } from "./pages/CreditNotesPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { EmployeesPage } from "./pages/EmployeesPage.jsx";
import { InventoryPage } from "./pages/InventoryPage.jsx";
import { InvoicePage } from "./pages/InvoicePage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { ProductsPage } from "./pages/ProductsPage.jsx";

const PAGES = [
  { id: "dashboard", label: "Dashboard", roles: ["admin", "employee"] },
  { id: "products", label: "Products", roles: ["admin", "employee"] },
  { id: "inventory", label: "Inventory", roles: ["admin"] },
  { id: "employees", label: "Employees", roles: ["admin"] },
  { id: "invoices", label: "Invoices", roles: ["admin", "employee"] },
  { id: "credit-notes", label: "Credit Notes", roles: ["admin", "employee"] }
];

function getStoredValue(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStoredValue(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures and keep the app usable in browsers with blocked storage.
  }
}

function removeStoredValue(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage failures and keep the app usable in browsers with blocked storage.
  }
}

function readStoredSession() {
  const saved = getStoredValue("hero-stationary-session");

  if (!saved) {
    return null;
  }

  try {
    const parsed = JSON.parse(saved);
    const hasRequiredShape = parsed?.token && parsed?.user?.role && parsed?.user?.name;

    if (!hasRequiredShape) {
      removeStoredValue("hero-stationary-session");
      return null;
    }

    return parsed;
  } catch {
    removeStoredValue("hero-stationary-session");
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [salesPeriod, setSalesPeriod] = useState("monthly");
  const [activePage, setActivePage] = useState("dashboard");
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [confirmState, setConfirmState] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthToken(session?.token || "");
  }, [session]);

  useEffect(() => {
    if (!session?.token) {
      setLoading(false);
      return;
    }
    loadData();
  }, [session?.token, salesPeriod]);

  useEffect(() => {
    if (!status.message || status.type !== "success") {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setStatus({ type: "", message: "" });
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [status]);

  const availablePages = PAGES.filter((page) => page.roles.includes(session?.user?.role));
  const currentUser = session?.user ?? null;

  useEffect(() => {
    if (availablePages.length > 0 && !availablePages.some((page) => page.id === activePage)) {
      setActivePage(availablePages[0].id);
    }
  }, [activePage, availablePages]);

  async function loadData() {
    try {
      setLoading(true);
      const requests = [
        api.getDashboard(salesPeriod),
        api.getProducts(),
        api.getLowStockProducts(),
        api.getInvoices(),
        api.getCreditNotes()
      ];

      if (session?.user?.role === "admin") {
        requests.push(api.getUsers());
      }

      const [dashboardData, productData, lowStockData, invoiceData, creditData, userData = []] = await Promise.all(requests);

      setSummary(dashboardData);
      setProducts(productData);
      setLowStockProducts(lowStockData);
      setInvoices(invoiceData);
      setCreditNotes(creditData);
      setUsers(userData);
    } catch (error) {
      if (error.message === "Authentication required.") {
        handleLogout();
        return;
      }
      setStatus({ type: "error", message: error.message });
    } finally {
      setLoading(false);
    }
  }

  function showSuccess(message) {
    setStatus({ type: "success", message });
  }

  function showError(error) {
    setStatus({ type: "error", message: error.message || error });
  }

  function requestConfirm({ title, message, confirmLabel = "Confirm", onConfirm }) {
    setConfirmState({
      title,
      message,
      confirmLabel,
      onConfirm
    });
  }

  async function handleConfirm() {
    if (!confirmState?.onConfirm) {
      return;
    }

    const action = confirmState.onConfirm;
    setConfirmState(null);
    await action();
  }

  function handleLogin(nextSession) {
    setSession(nextSession);
    setStoredValue("hero-stationary-session", JSON.stringify(nextSession));
    setStatus({ type: "success", message: `Signed in as ${nextSession.user.role}.` });
  }

  function handleLogout() {
    setSession(null);
    setAuthToken("");
    removeStoredValue("hero-stationary-session");
    setSummary(null);
    setProducts([]);
    setUsers([]);
    setLowStockProducts([]);
    setInvoices([]);
    setCreditNotes([]);
    setStatus({ type: "", message: "" });
  }

  const pageProps = useMemo(() => ({
    currentUser,
    salesPeriod,
    products,
    users,
    invoices,
    creditNotes,
    lowStockProducts,
    summary,
    onRefresh: loadData,
    onSalesPeriodChange: setSalesPeriod,
    onSuccess: showSuccess,
    onError: showError,
    onConfirm: requestConfirm
  }), [currentUser, salesPeriod, products, users, invoices, creditNotes, lowStockProducts, summary]);

  if (!session || !currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img src={heroLogo} alt="Hero Stationers" className="brand-logo" />
          <span className="brand-role">{currentUser.role === "admin" ? "Admin Panel" : "Employee Panel"}</span>
        </div>
        <nav className="nav-list">
          {availablePages.map((page) => (
            <button
              key={page.id}
              type="button"
              className={page.id === activePage ? "nav-link active" : "nav-link"}
              onClick={() => setActivePage(page.id)}
            >
              {page.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="main-panel">
        <header className="topbar">
          <div>
            <p className="eyebrow">Hero Stationers (Pvt) Ltd.</p>
            <h1>{availablePages.find((page) => page.id === activePage)?.label}</h1>
          </div>
          <div className="topbar-actions">
            <span className="user-chip">{currentUser.name} ({currentUser.role})</span>
            <button type="button" className="ghost" onClick={loadData}>Refresh</button>
            <button type="button" className="ghost" onClick={handleLogout}>Logout</button>
          </div>
        </header>

        {status.message ? (
          <div className={`banner ${status.type}`}>
            <span>{status.message}</span>
            <button type="button" className="banner-close" onClick={() => setStatus({ type: "", message: "" })}>
              Close
            </button>
          </div>
        ) : null}

        {activePage === "dashboard" ? <DashboardPage {...pageProps} loading={loading} /> : null}
        {activePage === "products" ? <ProductsPage {...pageProps} loading={loading} /> : null}
        {activePage === "inventory" ? <InventoryPage {...pageProps} loading={loading} /> : null}
        {activePage === "employees" ? <EmployeesPage {...pageProps} loading={loading} /> : null}
        {activePage === "invoices" ? <InvoicePage {...pageProps} loading={loading} /> : null}
        {activePage === "credit-notes" ? <CreditNotesPage {...pageProps} loading={loading} /> : null}
      </div>

      {confirmState ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h2 id="confirm-title">{confirmState.title}</h2>
            <p>{confirmState.message}</p>
            <div className="modal-actions">
              <button type="button" className="ghost" onClick={() => setConfirmState(null)}>Cancel</button>
              <button type="button" className="danger-fill" onClick={handleConfirm}>{confirmState.confirmLabel}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
