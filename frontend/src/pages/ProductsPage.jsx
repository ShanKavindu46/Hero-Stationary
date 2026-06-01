import React, { useMemo, useState } from "react";
import { api } from "../api.js";

const emptyForm = {
  id: null,
  name: "",
  sku: "",
  unitPrice: "",
  discountPercentage: "0",
  stockQuantity: "",
  reorderLevel: ""
};

const currency = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
  maximumFractionDigits: 2
});

export function ProductsPage({ currentUser, products, onRefresh, onSuccess, onError, onConfirm, loading }) {
  const [form, setForm] = useState(emptyForm);
  const [searchTerm, setSearchTerm] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const isAdmin = currentUser?.role === "admin";

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query);

      if (!matchesSearch) {
        return false;
      }

      if (stockFilter === "low") {
        return product.stockQuantity <= product.reorderLevel;
      }

      if (stockFilter === "out") {
        return product.stockQuantity === 0;
      }

      if (stockFilter === "available") {
        return product.stockQuantity > product.reorderLevel;
      }

      return true;
    });
  }, [products, searchTerm, stockFilter]);

  async function handleSubmit(event) {
    event.preventDefault();

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      unitPrice: Number(form.unitPrice),
      discountPercentage: Number(form.discountPercentage),
      stockQuantity: Number(form.stockQuantity),
      reorderLevel: Number(form.reorderLevel)
    };

    try {
      if (form.id) {
        await api.updateProduct(form.id, payload);
        onSuccess("Product updated.");
      } else {
        await api.createProduct(payload);
        onSuccess("Product added.");
      }
      setForm(emptyForm);
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteProduct(id);
      onSuccess("Product deleted.");
      if (form.id === id) {
        setForm(emptyForm);
      }
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  function confirmDelete(product) {
    onConfirm({
      title: "Delete product?",
      message: `${product.name} will be removed from the product list. This cannot be undone.`,
      confirmLabel: "Delete",
      onConfirm: () => handleDelete(product.id)
    });
  }

  return (
    <div className="page-stack">
      {isAdmin ? (
        <section className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Products</p>
              <h2>Add or edit products</h2>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleSubmit}>
            <label>
              Product name
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </label>
            <label>
              SKU
              <input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} required />
            </label>
            <label>
              Unit price
              <input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} required />
            </label>
            <label>
              Discount %
              <input type="number" min="0" max="100" step="0.01" value={form.discountPercentage} onChange={(event) => setForm({ ...form, discountPercentage: event.target.value })} required />
            </label>
            <label>
              Quantity
              <input type="number" min="0" step="1" value={form.stockQuantity} onChange={(event) => setForm({ ...form, stockQuantity: event.target.value })} required />
            </label>
            <label>
              Reorder level
              <input type="number" min="0" step="1" value={form.reorderLevel} onChange={(event) => setForm({ ...form, reorderLevel: event.target.value })} required />
            </label>
            <div className="form-actions">
              <button type="submit">{form.id ? "Update Product" : "Add Product"}</button>
              <button type="button" className="ghost" onClick={() => setForm(emptyForm)}>Clear</button>
            </div>
          </form>
        </section>
      ) : (
        <section className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Products</p>
              <h2>Product list</h2>
            </div>
          </div>
          <p className="helper-text">Employees can view products. Product changes are restricted to admin accounts.</p>
        </section>
      )}

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Product List</p>
            <h2>All products</h2>
          </div>
        </div>

        <div className="toolbar">
          <label className="toolbar-field">
            Search
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by name or SKU"
            />
          </label>
          <label className="toolbar-field">
            Filter
            <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
              <option value="all">All products</option>
              <option value="available">Available stock</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
            </select>
          </label>
        </div>

        <p className="helper-text">
          Showing {filteredProducts.length} of {products.length} product{products.length === 1 ? "" : "s"}.
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>SKU</th>
                <th>Price</th>
                <th>Discount</th>
                <th>Final Price</th>
                <th>Quantity</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.sku}</td>
                  <td>{currency.format(product.unitPrice)}</td>
                  <td>{Number(product.discountPercentage || 0)}%</td>
                  <td>{currency.format(product.discountedUnitPrice ?? product.unitPrice)}</td>
                  <td>{product.stockQuantity}</td>
                  <td className="actions-cell">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          className="ghost small"
                          onClick={() => setForm({
                            id: product.id,
                            name: product.name,
                            sku: product.sku,
                            unitPrice: product.unitPrice,
                            discountPercentage: product.discountPercentage,
                            stockQuantity: product.stockQuantity,
                            reorderLevel: product.reorderLevel
                          })}
                        >
                          Edit
                        </button>
                        <button type="button" className="ghost small danger-button" onClick={() => confirmDelete(product)}>
                          Delete
                        </button>
                      </>
                    ) : (
                      <span className="muted-text">View only</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filteredProducts.length === 0 ? (
                <tr><td colSpan="7" className="empty">No products match your search or filter.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
