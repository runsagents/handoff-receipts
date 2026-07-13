# Synthetic illustrative acceptance

This is a fictional example of how `release-agent-2` could accept `example-receipt.md`. It is an acceptance record, not another handoff receipt, so it is not validated against the receipt schema.

## Receipt gate

- [x] A receipt was supplied and `node scripts/validate-receipt.mjs examples/example-receipt.md` passed.
- [x] Both listed artifacts were inspected within the allowed territory.
- [x] The verification command was independently re-run; four tests passed.
- [x] The unresolved dead-letter queue risk was understood and assigned to the release check.
- [x] Sender and receiver identities and the timestamp were present.

## Acceptance

Accepted by fictional agent `release-agent-2` at `2026-07-14T09:42:00Z` for the next bounded step: verify the deployment queue name. Acceptance confirms the checks above; it does not erase the unresolved risk or prove production correctness.
