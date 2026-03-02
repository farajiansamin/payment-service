const { query } = require("./db");
const logger = require("./logger");

// In a real service this calls Stripe; here it simulates the logic
async function createPayment({ amount, currency, customerId, idempotencyKey }) {
  // Check for duplicate using idempotency key
  if (idempotencyKey) {
    const existing = await query(
      "SELECT * FROM payments WHERE idempotency_key = $1",
      [idempotencyKey]
    );
    if (existing.rows.length > 0) {
      logger.info("idempotent_payment_returned", { idempotencyKey });
      return existing.rows[0];
    }
  }

  const result = await query(
    `INSERT INTO payments (amount, currency, customer_id, idempotency_key, status, created_at)
     VALUES ($1, $2, $3, $4, 'pending', NOW())
     RETURNING *`,
    [amount, currency, customerId, idempotencyKey || null]
  );

  return result.rows[0];
}

async function getPayment(id) {
  const result = await query("SELECT * FROM payments WHERE id = $1", [id]);
  return result.rows[0] || null;
}

module.exports = { createPayment, getPayment };
