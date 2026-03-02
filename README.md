# Payment Service

A Node.js microservice handling payment processing for the platform.

## Architecture

```
POST /payments        → validates → charges → stores transaction
GET  /payments/:id    → fetch transaction status
POST /refunds         → initiate refund
GET  /health          → health check
```

## Tech Stack

- Node.js 20
- Express
- PostgreSQL (transactions DB)
- Redis (idempotency cache)
- Stripe SDK (payment gateway)

## Running locally

```bash
npm install
cp .env.example .env
npm start
```

## Environment Variables

```
PORT=3001
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
MAX_RETRY_ATTEMPTS=3
PAYMENT_TIMEOUT_MS=5000
```

## Common Issues

See `docs/runbook.md` for known failure modes and resolution steps.
