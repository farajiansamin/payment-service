require("dotenv").config();
const express = require("express");
const { createPayment, getPayment } = require("./payments");
const { createRefund } = require("./refunds");
const { checkDbConnection } = require("./db");
const logger = require("./logger");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;
const PAYMENT_TIMEOUT_MS = parseInt(process.env.PAYMENT_TIMEOUT_MS || "5000");

// Health check — used by ECS/k8s liveness probe
app.get("/health", async (req, res) => {
  const dbOk = await checkDbConnection();
  if (!dbOk) {
    return res.status(503).json({ status: "unhealthy", reason: "db_unreachable" });
  }
  res.json({ status: "ok", version: "1.2.0" });
});

// Create a new payment
app.post("/payments", async (req, res) => {
  const { amount, currency, customerId, idempotencyKey } = req.body;

  if (!amount || !customerId) {
    return res.status(400).json({ error: "amount and customerId are required" });
  }

  // Timeout guard — Stripe calls can hang under high load
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("PAYMENT_TIMEOUT")), PAYMENT_TIMEOUT_MS)
  );

  try {
    const result = await Promise.race([
      createPayment({ amount, currency: currency || "usd", customerId, idempotencyKey }),
      timeoutPromise,
    ]);
    logger.info("payment_created", { paymentId: result.id, customerId, amount });
    res.status(201).json(result);
  } catch (err) {
    if (err.message === "PAYMENT_TIMEOUT") {
      logger.error("payment_timeout", { customerId, amount });
      return res.status(504).json({ error: "Payment gateway timeout. Retry with same idempotencyKey." });
    }
    if (err.code === "card_declined") {
      return res.status(402).json({ error: "Card declined", code: err.code });
    }
    logger.error("payment_error", { error: err.message, customerId });
    res.status(500).json({ error: "Internal payment error" });
  }
});

// Get payment status
app.get("/payments/:id", async (req, res) => {
  try {
    const payment = await getPayment(req.params.id);
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    res.json(payment);
  } catch (err) {
    logger.error("get_payment_error", { error: err.message, id: req.params.id });
    res.status(500).json({ error: "Failed to fetch payment" });
  }
});

// Refund a payment
app.post("/refunds", async (req, res) => {
  const { paymentId, reason } = req.body;
  if (!paymentId) return res.status(400).json({ error: "paymentId is required" });

  try {
    const refund = await createRefund({ paymentId, reason });
    logger.info("refund_created", { refundId: refund.id, paymentId });
    res.status(201).json(refund);
  } catch (err) {
    logger.error("refund_error", { error: err.message, paymentId });
    res.status(500).json({ error: "Failed to process refund" });
  }
});

app.listen(PORT, () => {
  logger.info(`payment-service listening on port ${PORT}`);
});
