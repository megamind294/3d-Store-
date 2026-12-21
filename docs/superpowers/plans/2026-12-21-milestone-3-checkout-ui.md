# Milestone 3: Simulated checkout and receipt UI plan

## Goal

Connect the verified cart and transactional checkout API through an accessible customer flow. A guest must be able to review an authoritative quote, explicitly confirm that no payment is taken, submit once with retry-safe idempotency, and receive a durable browser-held receipt reference.

## Scope

- Add strict parsing for checkout API success responses.
- Persist a pending idempotency key before submission so a network retry cannot create a second order.
- Persist a bounded list of guest receipt tokens locally; never put tokens in URLs or logs.
- Enable checkout only after a fresh, conflict-free authoritative quote.
- Add review, submitting, conflict, failure/retry, and receipt states to the existing accessible cart dialog.
- Clear the cart only after a validated successful checkout response.
- Show order snapshots, server-owned total, order reference, and explicit no-payment language.
- Preserve keyboard close/focus restoration and responsive conventional-list operation.

## Test-first sequence

1. Add failing checkout-response parsing tests.
2. Add failing persistence tests for pending-key reuse, cart-change rotation, bounded receipts, corrupt storage, and storage failures.
3. Add failing component tests for successful checkout, conflict preservation, network retry reuse, validation containment, and receipt rendering.
4. Implement the checkout storage domain and UI state machine.
5. Run lint, typecheck, all tests, production build, and diff checks.
6. Publish a stacked pull request and require green remote CI before recording evidence.

## Explicitly deferred

- Shared-persistence mutation rate limiting, the remaining Milestone 3 backend acceptance item.
- Receipt lookup after local storage is cleared.
- Account-owned order history and authentication (Milestone 4).
- Order administration and cancellation (Milestone 5).

