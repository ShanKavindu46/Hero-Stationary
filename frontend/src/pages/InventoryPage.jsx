import React, { useMemo, useState } from "react";
import { api } from "../api.js";

export function InventoryPage({ products, lowStockProducts, onRefresh, onSuccess, onError, loading }) {
  const [productId, setProductId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const productSuggestions = useMemo(
    () => getProductSuggestions(products, productSearch),
    [products, productSearch]
  );

  async function handleSubmit(event) {
    event.preventDefault();

    if (!productId) {
      onError(new Error("Select a product from the search results before adding stock."));
      return;
    }

    try {
      await api.addStock(productId, { quantity: Number(quantity) });
      onSuccess("Stock added successfully.");
      setQuantity("1");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  function handleProductSearchChange(event) {
    const value = event.target.value;
    const matchedProduct = findExactProductBySearchValue(products, value);

    setProductSearch(value);
    setIsProductDropdownOpen(true);
    setProductId(matchedProduct ? matchedProduct.id.toString() : "");
  }

  function selectProduct(product) {
    setProductSearch(getProductOptionLabel(product));
    setIsProductDropdownOpen(false);
    setProductId(product.id.toString());
  }

  return (
    <div className="page-stack two-column">
      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Inventory</p>
            <h2>Add new stock</h2>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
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
                required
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
            Quantity to add
            <input type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
          </label>
          <div className="form-actions">
            <button type="submit">Add Stock</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Alerts</p>
            <h2>Low stock items</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
                <th>Reorder Level</th>
              </tr>
            </thead>
            <tbody>
              {lowStockProducts.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.stockQuantity}</td>
                  <td>{product.reorderLevel}</td>
                </tr>
              ))}
              {!loading && lowStockProducts.length === 0 ? (
                <tr><td colSpan="3" className="empty">No low stock items.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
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
