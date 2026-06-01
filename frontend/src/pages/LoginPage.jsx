import React, { useState } from "react";
import { api } from "../api.js";

export function LoginPage({ onLogin }) {
  const [form, setForm] = useState({
    username: "",
    password: ""
  });
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setError("");
      const response = await api.login(form);
      onLogin(response);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <p className="eyebrow">Hero Stationary</p>
        <h1>Sign in</h1>
        <p className="login-copy">Use your admin or employee username and password to access the system.</p>

        {error ? <div className="banner error">{error}</div> : null}

        <form className="login-form" onSubmit={handleSubmit}>
          <label>
            Username
            <input
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required
            />
          </label>
          <button type="submit">Login</button>
        </form>
      </div>
    </div>
  );
}
