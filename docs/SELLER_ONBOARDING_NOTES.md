# Seller Onboarding Architecture & Technical Debt Notes

This document captures architecture notes, known limitations, and scheduled improvements for the seller onboarding and invite subsystem (`seller_invite`, `seller_request`, `seller_referral`, and `createSellerWithInviteWorkflow`).

---

## 1. Multi-Process Invite Consumption

Registration consumes an invite with a PostgreSQL conditional increment, checking status, expiry, soft deletion, and remaining uses in the same statement. No process-local mutex is used. The consumption transaction also writes a receipt keyed by invite and seller. Retried consumption is idempotent; compensation deletes that receipt and decrements only its own use, preserving concurrent successful registrations. The account workflow is nested so a failed claim compensates account creation.

Deploy migrations `Migration20261130120000` and `Migration20261130120001` before the updated application. The first adds consumption receipts; the second adds the quota generation and backfills missing reset dates. Existing invite usage counts remain intact.

## 2. Referral Creation and Links

Referral creation and its remote link are separate compensated workflow steps. The existing seller-created hook handles shipping profiles and INR regions; registration no longer calls it a second time.

## 3. Referral Quota and Issuance

`issueSellerInviteWorkflow` locks the referral row in a PostgreSQL transaction, evaluates whether its period is due, resets when eligible, debits one unit, and inserts a pending invite. The built-in remote-link step runs next, followed by activation. A pending invite cannot be consumed. Failure before activation removes the pending invite and atomically refunds its debit without restoring a stale quota snapshot.

`quota_generation` advances only when quota is replenished. Refunds apply only to the originating generation, so a late rollback cannot increase a new month's allowance. Reputation penalties change the remaining quota and reset deadline without changing the generation. The daily qualification job replenishes only due periods, never spent quota within an existing period.

### Verification

Run the focused suite against a disposable PostgreSQL database (it creates and drops a unique schema):

```bash
cd packages/api
INVITE_TEST_DATABASE_URL=postgres://localhost/test_db bun run test:integration:http --watchman=false --runTestsByPath integration-tests/http/invite-integrity.spec.ts
```

Without `INVITE_TEST_DATABASE_URL`, database tests are explicitly skipped; authorization boundary tests still run. These test actual concurrent PostgreSQL claims and reservations, plus workflow rollback with an injected link failure. They do not replace a full HTTP seller-registration smoke test.

---

## 4. `seller_invite.role` Usage

### Note
The `role` field on admin-created invites is currently populated with `'seller'`, but the gate middleware (`requireSellerInviteCode`) does not evaluate or enforce it at consumption time.

### Future Context (Prompt 9)
Role semantics are reserved for Prompt 9 when seller-generated invites and quota enforcement are introduced:
- `seller_invite.role` is currently unused by the gate middleware. Reserved for Prompt 9 (seller-generated invites). Do not rely on it for access control until Prompt 9 lands.

---

## 5. Legacy Invites Without `request_id`

`request_id` was added to `seller_invite` in Migration `Migration20261124210328.ts` but intentionally not backfilled for existing legacy records. Existing invites have `request_id = NULL`.
- Consuming a legacy invite fires `console.warn: [optionalApproveStep] Legacy invite without request_id: <id>. Falling back to reviewed_by heuristic.`
- This warning is expected and temporary: legacy invites naturally expire within 14 days (`expires_at`), after which all active invites in circulation will have explicit `request_id` mappings.

---

## 6. Output & Response Constraints for Agents
- Do not re-paste full schema outputs or existing unchanged files in responses.
- Only deliver the newly introduced diffs, newly created files, and specific verification results requested by the prompt.


