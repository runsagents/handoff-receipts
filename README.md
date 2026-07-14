**Production-stakes handoffs need evidence, not a summary.**
**A receipt records claims and checks; it does not prove that the work is correct.**

# handoff-receipts

| | |
|---|---|
| **Problem** | A clean handoff summary can omit the unresolved risk or evidence the receiver needs |
| **Theory** | [Provenance recording](https://www.w3.org/TR/prov-dm/) preserves where claims came from and how ownership changed |
| **This tool** | Structured receipts make scope territory decisions risks evidence and acceptance checks explicit |

```mermaid
flowchart LR
  A[Completed work] --> B[Structured receipt]
  B --> C[Schema validation]
  C --> D[Receiver inspection]
  D --> E[Independent verification]
  E --> F[Accept or refuse]
```


An agent finished a change and handed the next agent a clean summary. The summary omitted one unresolved deployment risk. The receiver trusted the green test line, continued, and lost a day tracing an issue the sender had already noticed. Nothing malicious happened; the handoff simply had no required place for the uncomfortable fact.

`handoff-receipts` makes that omission harder. Every agent-to-agent or agent-to-human transfer gets a small, structured receipt that can be validated before acceptance.

## What a receipt carries

| Field | Why it exists |
| --- | --- |
| Task and scope | Defines the promise and its boundary, including what was not attempted. |
| Allowed paths / territory | Shows where the sender was authorized to operate and makes boundary drift visible. |
| Decisions made, with why | Preserves consequential choices and the evidence or constraint behind them. |
| Unresolved risks | Stops known uncertainty from disappearing inside a success-shaped summary. |
| Verification command and result | Makes the evidence reproducible and distinguishes passed, failed, and not-run checks. |
| Artifacts produced | Gives the receiver an exact inspection set. |
| Acceptance checklist | States what the receiver must independently confirm before taking ownership. |
| Sender and receiver identities | Makes the transfer explicit, whether either party is an agent or human. |
| Timestamp | Places the claims and evidence at a specific moment. |

The JSON Schema is in `schemas/handoff-receipt.schema.json`. A receipt may be a JSON object or Markdown with YAML frontmatter.

## Install

Requires Node.js 18 or newer and has no runtime or development dependencies.

```sh
git clone https://github.com/runsagents/handoff-receipts.git
cd handoff-receipts
npm test
```

To use it as an agent skill, place or symlink the repository where your agent discovers skills, keeping `SKILL.md`, `scripts/`, `schemas/`, and `templates/` together.

## Validate your first receipt

Copy the template, edit every value, then run the validator from the repository root:

```sh
cp templates/handoff-receipt.md my-handoff.md
node scripts/validate-receipt.mjs my-handoff.md
```

Successful output is:

```text
✓ my-handoff.md is a valid handoff receipt
```

Try the shipped synthetic example without editing anything:

```sh
node scripts/validate-receipt.mjs examples/example-receipt.md
```

```text
✓ examples/example-receipt.md is a valid handoff receipt
```

Invalid receipts exit with status `1` and print each schema error. Calling the script without a path exits with status `2` and prints usage.

## The acceptance rule

No receipt, no acceptance. Ask the sender politely for a receipt instead of reconstructing one on their behalf.

A structurally valid receipt still has to earn acceptance. The receiver inspects the listed artifacts, checks the territory, independently runs safe and authorized verification, acknowledges every unresolved risk, and confirms every checklist item. If any check fails, the receiver refuses acceptance and names the correction required. See `examples/example-acceptance.md` for a synthetic record of that gate.

## Limitations

- Validation checks structure, not whether a claim or pasted command output is true.
- A receipt does not grant authorization, replace code review, or establish provenance or identity cryptographically.
- The bundled YAML reader intentionally supports the straightforward subset used by the template: indentation-based objects and arrays, scalar values, and `|` block strings. YAML anchors, tags, flow collections beyond empty `[]` / `{}`, and multi-document files are not supported; use JSON for those needs.
- Receipts can expose sensitive paths, outputs, or risks. Redact secrets while preserving enough evidence for the receiver to decide safely.
- A passing historical verification result can become stale as code, dependencies, data, or infrastructure changes.

## Attribution

Created for [runsagents](https://github.com/runsagents) and Shakhzod’s “agent work with receipts” brand. The concept has kinship with Matt Pocock’s handoff skill and Superpowers worktree workflows; this project uses an original schema and original text, with no reuse. Details are in `ATTRIBUTION.md`.

Dedicated to the public domain under [CC0 1.0 Universal](LICENSE).

## Terminology & prior art
This pattern is known in the field as [provenance recording](https://www.w3.org/TR/prov-dm/), related to verifiable [attestations](https://slsa.dev/spec/v1.2/build-provenance).
This implementation adds handoff-specific task state, ownership transfer, and verification evidence.
