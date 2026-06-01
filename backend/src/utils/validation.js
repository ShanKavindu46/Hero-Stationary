export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function parseId(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseNonNegativeNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function parsePositiveInteger(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function safeRollback(connection) {
  try {
    await connection.rollback();
  } catch {
    // Ignore rollback failures and propagate the original error.
  }
}
