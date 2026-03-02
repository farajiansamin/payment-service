# Changelog

## [1.2.0] - 2026-02-28

### Changed
- Upgraded `stripe` SDK from v12.x to v13.x to fix memory leak in webhook handler
- Bumped container memory limit from 128Mi to 256Mi in k8s deployment
- Set `PAYMENT_TIMEOUT_MS` default to 5000ms (was 3000ms) to reduce false timeout errors

### Fixed
- Payments could be duplicated when Redis was unavailable (idempotency fallback now fails closed)

---

## [1.1.0] - 2026-02-10

### Added
- `/refunds` endpoint
- Idempotency key support for POST /payments

### Fixed
- DB pool not released on unhandled error paths (connection leak)

---

## [1.0.0] - 2026-01-15

- Initial release: POST /payments, GET /payments/:id, GET /health
