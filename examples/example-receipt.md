---
schemaVersion: "1.0"
task:
  summary: "Add retry limits to a synthetic queue worker"
  scope: "Changed the illustrative worker retry loop and its unit test; deployment configuration was out of scope."
territory:
  allowedPaths:
    - "src/worker.mjs"
    - "tests/worker.test.mjs"
decisions:
  - decision: "Cap retries at three attempts"
    why: "The synthetic service budget permits one initial attempt and two retries before dead-lettering."
  - decision: "Keep backoff calculation pure"
    why: "A pure function makes the timing policy deterministic in tests."
unresolvedRisks:
  - risk: "The production dead-letter queue name is not represented in the fixture."
    impact: "A deployment with a mismatched queue name could drop exhausted jobs."
    mitigation: "Confirm the queue name in deployment configuration before release."
verification:
  command: "node --test tests/worker.test.mjs"
  result:
    status: "passed"
    exitCode: 0
    output: |
      tests 4
      pass 4
      fail 0
artifacts:
  - path: "src/worker.mjs"
    description: "Synthetic queue worker with bounded retries."
  - path: "tests/worker.test.mjs"
    description: "Synthetic tests for success, retry, and dead-letter behavior."
acceptanceChecklist:
  - "Inspect the retry cap and dead-letter branch in src/worker.mjs"
  - "Run node --test tests/worker.test.mjs and confirm four passing tests"
  - "Confirm the production dead-letter queue name before release"
sender:
  name: "build-agent-7"
  kind: "agent"
receiver:
  name: "release-agent-2"
  kind: "agent"
timestamp: "2026-07-14T09:30:00Z"
---

# Synthetic illustrative receipt

This receipt is fictional. Its names, paths, command output, and risk exist only to demonstrate the format.
