# Payment Service Runbook

## Common Failure Modes

### 1. Payment Gateway Timeouts (504s)

**Symptoms:** Spike in HTTP 504 responses from `/payments`, logs show `payment_timeout` errors.

**Causes:**
- Stripe API latency spikes
- `PAYMENT_TIMEOUT_MS` set too low
- High database connection pool exhaustion causing slow idempotency checks

**Resolution:**
```bash
# Check current timeout config
kubectl get deployment payment-service -o jsonpath='{.spec.template.spec.containers[0].env}'

# Temporarily increase timeout
kubectl set env deployment/payment-service PAYMENT_TIMEOUT_MS=10000

# Check DB pool exhaustion
kubectl exec -it $(kubectl get pod -l app=payment-service -o name | head -1) -- \
  node -e "const {pool} = require('./src/db'); pool.query('SELECT count(*) FROM pg_stat_activity').then(r => console.log(r.rows))"
```

---

### 2. High Rate of 500 Errors

**Symptoms:** Intermittent 500s on `/payments`, `payment_error` in logs.

**Causes:**
- DB connection pool exhausted (`max: 10` default)
- Redis unavailable (idempotency cache miss falls through to DB)
- OOM restart loop in container

**Resolution:**
```bash
# Check pod restarts
kubectl get pods -l app=payment-service

# Check memory usage
kubectl top pods -l app=payment-service

# Increase DB pool if connection errors
kubectl set env deployment/payment-service DB_POOL_MAX=20

# Restart pods cleanly
kubectl rollout restart deployment/payment-service
```

---

### 3. OOMKilled Containers

**Symptoms:** Pods restarting, `OOMKilled` in pod events, payment success rate drops.

**Causes:**
- Memory leak in Stripe webhook handler (known issue in v12.x, fixed in v13)
- Large batch payment jobs running concurrently

**Resolution:**
```bash
# Check pod events
kubectl describe pod $(kubectl get pod -l app=payment-service -o name | head -1)

# Increase memory limit (temporary fix)
kubectl set resources deployment/payment-service \
  -c payment-service --limits=memory=512Mi

# Permanent fix: upgrade stripe SDK
npm install stripe@13
kubectl rollout restart deployment/payment-service
```

---

### 4. Duplicate Payments

**Symptoms:** Customers charged twice, duplicate rows in payments table.

**Causes:**
- Client retrying without idempotency key
- Redis down causing idempotency check to fail open

**Resolution:**
- Ensure all clients send `idempotencyKey` in request body
- Check Redis health: `redis-cli -u $REDIS_URL ping`
- Query duplicate payments:
  ```sql
  SELECT customer_id, amount, COUNT(*)
  FROM payments
  WHERE created_at > NOW() - INTERVAL '1 hour'
  GROUP BY customer_id, amount
  HAVING COUNT(*) > 1;
  ```
