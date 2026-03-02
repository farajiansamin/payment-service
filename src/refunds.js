const { query } = require("./db");

async function createRefund({ paymentId, reason }) {
  const payment = await query("SELECT * FROM payments WHERE id = $1", [paymentId]);
  if (!payment.rows[0]) throw new Error("Payment not found");
  if (payment.rows[0].status === "refunded") throw new Error("Already refunded");

  await query("UPDATE payments SET status = 'refunded' WHERE id = $1", [paymentId]);

  const result = await query(
    `INSERT INTO refunds (payment_id, reason, created_at)
     VALUES ($1, $2, NOW()) RETURNING *`,
    [paymentId, reason || "customer_request"]
  );

  return result.rows[0];
}

module.exports = { createRefund };
