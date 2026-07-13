---
schemaVersion: "1.0"
task:
  summary: "Replace with the task being handed off"
  scope: "State what was and was not part of this work"
territory:
  allowedPaths:
    - "path/or/territory/authorized/by/the/owner"
decisions:
  - decision: "Record a consequential choice"
    why: "Record the reason, constraint, or evidence behind it"
unresolvedRisks:
  - risk: "Name what remains uncertain or unsafe"
    impact: "Explain what could happen"
    mitigation: "Give the receiver a practical next move"
verification:
  command: "the exact reproducible command"
  result:
    status: "not-run"
    exitCode: null
    output: "Not run: replace this with the reason, or run the command and paste its concise output."
artifacts:
  - path: "relative/path/to/artifact"
    description: "Explain what the artifact is"
acceptanceChecklist:
  - "Inspect every artifact listed above"
  - "Re-run the verification command and reconcile any different result"
  - "Acknowledge every unresolved risk before continuing"
sender:
  name: "sender identity"
  kind: "agent"
receiver:
  name: "receiver identity"
  kind: "human"
timestamp: "2026-01-01T00:00:00Z"
---

# Handoff receipt

The frontmatter is the receipt. Keep any prose below it short and non-authoritative; validation applies to the structured frontmatter only.
