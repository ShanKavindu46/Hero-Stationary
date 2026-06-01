const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
let authToken = "";

export function setAuthToken(token) {
  authToken = token || "";
}

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers || {})
      },
      ...options
    });
  } catch {
    throw new Error("Cannot connect to the server. Check that the backend is running on localhost:5000.");
  }

  if (!response.ok) {
    let message = "Request failed";

    try {
      const body = await response.json();
      message = body.message || message;
    } catch {
      message = response.statusText || message;
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return null;
  }

  return response.json();
}

export const api = {
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  getDashboard: (period = "monthly") => request(`/dashboard/summary?period=${encodeURIComponent(period)}`),
  getProducts: () => request("/products"),
  createProduct: (payload) => request("/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) => request(`/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: "DELETE" }),
  addStock: (id, payload) => request(`/inventory/${id}/add-stock`, { method: "PATCH", body: JSON.stringify(payload) }),
  getLowStockProducts: () => request("/inventory/low-stock"),
  getUsers: () => request("/users"),
  createUser: (payload) => request("/users", { method: "POST", body: JSON.stringify(payload) }),
  updateUserPassword: (id, payload) => request(`/users/${id}/password`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteUser: (id) => request(`/users/${id}`, { method: "DELETE" }),
  getInvoices: () => request("/invoices"),
  getInvoice: (id) => request(`/invoices/${id}`),
  createInvoice: (payload) => request("/invoices", { method: "POST", body: JSON.stringify(payload) }),
  deleteInvoice: (id) => request(`/invoices/${id}`, { method: "DELETE" }),
  getCreditNotes: () => request("/credit-notes"),
  getCreditNote: (id) => request(`/credit-notes/${id}`),
  createCreditNote: (payload) => request("/credit-notes", { method: "POST", body: JSON.stringify(payload) }),
  deleteCreditNote: (id) => request(`/credit-notes/${id}`, { method: "DELETE" })
};
