import React, { useMemo, useState } from "react";
import { api } from "../api.js";

const emptyCreateForm = {
  name: "",
  username: "",
  password: "",
  role: "employee"
};

export function EmployeesPage({ users, onRefresh, onSuccess, onError, onConfirm, loading }) {
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [passwordDrafts, setPasswordDrafts] = useState({});

  const employeeUsers = useMemo(
    () => users.filter((user) => user.role === "employee"),
    [users]
  );

  const adminUsers = useMemo(
    () => users.filter((user) => user.role === "admin"),
    [users]
  );

  async function handleCreate(event) {
    event.preventDefault();

    try {
      await api.createUser({
        name: createForm.name.trim(),
        username: createForm.username.trim(),
        password: createForm.password,
        role: createForm.role
      });
      setCreateForm(emptyCreateForm);
      onSuccess(createForm.role === "admin" ? "Admin account created." : "Employee account created.");
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  async function handlePasswordChange(user) {
    const password = passwordDrafts[user.id] || "";

    try {
      await api.updateUserPassword(user.id, { password });
      setPasswordDrafts((current) => ({ ...current, [user.id]: "" }));
      onSuccess(`Password updated for ${user.username}.`);
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  async function handleDelete(user) {
    try {
      await api.deleteUser(user.id);
      onSuccess(`Employee account ${user.username} deleted.`);
      await onRefresh();
    } catch (error) {
      onError(error);
    }
  }

  function confirmDelete(user) {
    onConfirm({
      title: "Delete employee account?",
      message: `${user.username} will no longer be able to log in to the system.`,
      confirmLabel: "Delete",
      onConfirm: () => handleDelete(user)
    });
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">User Accounts</p>
            <h2>Create admin or employee login</h2>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleCreate}>
          <label>
            Name
            <input value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} required />
          </label>
          <label>
            Username
            <input value={createForm.username} onChange={(event) => setCreateForm({ ...createForm, username: event.target.value })} required />
          </label>
          <label>
            Account type
            <select value={createForm.role} onChange={(event) => setCreateForm({ ...createForm, role: event.target.value })}>
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            Password
            <input type="password" value={createForm.password} onChange={(event) => setCreateForm({ ...createForm, password: event.target.value })} required />
          </label>
          <div className="form-actions full-row">
            <button type="submit">{createForm.role === "admin" ? "Create Admin" : "Create Employee"}</button>
            <button type="button" className="ghost" onClick={() => setCreateForm(emptyCreateForm)}>Clear</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admins</p>
            <h2>Current admin accounts</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {adminUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.username}</td>
                  <td>{formatDate(user.createdAt)}</td>
                </tr>
              ))}
              {!loading && adminUsers.length === 0 ? (
                <tr><td colSpan="3" className="empty">No admin accounts found.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Employees</p>
            <h2>Employee accounts and passwords</h2>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Created</th>
                <th>Password</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employeeUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.username}</td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    <input
                      type="password"
                      value={passwordDrafts[user.id] ?? ""}
                      onChange={(event) => setPasswordDrafts((current) => ({
                        ...current,
                        [user.id]: event.target.value
                      }))}
                      placeholder="New password"
                    />
                  </td>
                  <td className="actions-cell">
                    <button type="button" className="ghost small" onClick={() => handlePasswordChange(user)}>
                      Change Password
                    </button>
                    <button type="button" className="ghost small danger-button" onClick={() => confirmDelete(user)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && employeeUsers.length === 0 ? (
                <tr><td colSpan="5" className="empty">No employee accounts found.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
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
