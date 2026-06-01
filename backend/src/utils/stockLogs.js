export async function createStockLog(connection, { itemId, changeType, quantity }) {
  await connection.query(
    `
      INSERT INTO stock_logs (item_id, change_type, quantity)
      VALUES (?, ?, ?)
    `,
    [itemId, changeType, quantity]
  );
}
