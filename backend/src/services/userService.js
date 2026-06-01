import pool from "../config/db.js";
import { hashPassword } from "../utils/passwords.js";

export async function initializeUsers() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(80) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('admin', 'employee') NOT NULL DEFAULT 'employee',
      name VARCHAR(150) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await ensureDefaultUser({
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "admin123",
    role: "admin",
    name: "Admin"
  });

  await ensureDefaultUser({
    username: process.env.EMPLOYEE_USERNAME || "employee",
    password: process.env.EMPLOYEE_PASSWORD || "employee123",
    role: "employee",
    name: "Employee"
  });
}

export async function findUserByUsername(username) {
  const [rows] = await pool.query(
    `
      SELECT id, username, password_hash AS passwordHash, role, name
      FROM users
      WHERE username = ?
      LIMIT 1
    `,
    [username]
  );

  return rows[0] || null;
}

export async function getUsers() {
  const [rows] = await pool.query(
    `
      SELECT id, username, role, name, created_at AS createdAt
      FROM users
      ORDER BY created_at DESC, id DESC
    `
  );

  return rows;
}

export async function createUser({ username, password, name, role }) {
  const passwordHash = await hashPassword(password);
  const [result] = await pool.query(
    `
      INSERT INTO users (username, password_hash, role, name)
      VALUES (?, ?, ?, ?)
    `,
    [username, passwordHash, role, name]
  );

  const [rows] = await pool.query(
    `
      SELECT id, username, role, name, created_at AS createdAt
      FROM users
      WHERE id = ?
      LIMIT 1
    `,
    [result.insertId]
  );

  return rows[0];
}

export async function updateUserPassword(id, password) {
  const passwordHash = await hashPassword(password);
  await pool.query(
    `
      UPDATE users
      SET password_hash = ?
      WHERE id = ?
    `,
    [passwordHash, id]
  );
}

export async function deleteUser(id) {
  await pool.query(
    `
      DELETE FROM users
      WHERE id = ?
    `,
    [id]
  );
}

async function ensureDefaultUser({ username, password, role, name }) {
  const existingUser = await findUserByUsername(username);

  if (existingUser) {
    return existingUser;
  }

  const passwordHash = await hashPassword(password);
  await pool.query(
    `
      INSERT INTO users (username, password_hash, role, name)
      VALUES (?, ?, ?, ?)
    `,
    [username, passwordHash, role, name]
  );

  return findUserByUsername(username);
}
