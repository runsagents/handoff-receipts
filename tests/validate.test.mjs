import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';

import {
  parseReceiptText,
  validateAgainstSchema,
  validateReceiptFile
} from '../scripts/validate-receipt.mjs';

const root = new URL('../', import.meta.url);
const schema = JSON.parse(await readFile(new URL('schemas/handoff-receipt.schema.json', root), 'utf8'));
const exampleText = await readFile(new URL('examples/example-receipt.md', root), 'utf8');
let directory;

before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'handoff-receipts-'));
});

after(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('the synthetic Markdown example validates', async () => {
  assert.deepEqual(await validateReceiptFile(new URL('examples/example-receipt.md', root)), []);
});

test('the Markdown parser reads nested YAML and block output', () => {
  const receipt = parseReceiptText(exampleText);
  assert.equal(receipt.task.summary, 'Add retry limits to a synthetic queue worker');
  assert.equal(receipt.decisions.length, 2);
  assert.equal(receipt.verification.result.exitCode, 0);
  assert.match(receipt.verification.result.output, /pass 4/);
});

test('a JSON receipt validates through the same schema', () => {
  const receipt = parseReceiptText(exampleText);
  const parsedJson = parseReceiptText(JSON.stringify(receipt));
  assert.deepEqual(validateAgainstSchema(parsedJson, schema), []);
});

test('missing required fields are rejected', () => {
  const receipt = parseReceiptText(exampleText);
  delete receipt.unresolvedRisks;
  assert.ok(validateAgainstSchema(receipt, schema).some((error) => error.includes('unresolvedRisks')));
});

test('unknown fields are rejected', () => {
  const receipt = parseReceiptText(exampleText);
  receipt.claimedConfidence = 1;
  assert.ok(validateAgainstSchema(receipt, schema).some((error) => error.includes('claimedConfidence')));
});

test('invalid verification states and timestamps are rejected', () => {
  const receipt = parseReceiptText(exampleText);
  receipt.verification.result.status = 'probably';
  receipt.timestamp = 'yesterday';
  const errors = validateAgainstSchema(receipt, schema);
  assert.ok(errors.some((error) => error.includes('/verification/result/status')));
  assert.ok(errors.some((error) => error.includes('/timestamp')));
});

test('impossible calendar dates are rejected', () => {
  const receipt = parseReceiptText(exampleText);
  receipt.timestamp = '2026-02-30T09:30:00Z';
  assert.ok(validateAgainstSchema(receipt, schema).some((error) => error.includes('/timestamp')));
});

test('malformed frontmatter reports a parsing error', () => {
  assert.throws(
    () => parseReceiptText('---\ntask:\n  summary: okay\n   scope: wrong\n---\n'),
    /Unexpected indentation/
  );
});

test('a receipt file containing JSON validates', async () => {
  const receipt = parseReceiptText(exampleText);
  const path = join(directory, 'receipt.json');
  await writeFile(path, JSON.stringify(receipt), 'utf8');
  assert.deepEqual(await validateReceiptFile(path), []);
});

test('the CLI exits 1 and identifies invalid receipts', async () => {
  const receipt = parseReceiptText(exampleText);
  receipt.acceptanceChecklist = [];
  const path = join(directory, 'invalid.json');
  await writeFile(path, JSON.stringify(receipt), 'utf8');

  const result = spawnSync(process.execPath, ['scripts/validate-receipt.mjs', path], {
    cwd: new URL('.', root),
    encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /acceptanceChecklist/);
});

test('the CLI exits 2 when no receipt path is supplied', () => {
  const result = spawnSync(process.execPath, ['scripts/validate-receipt.mjs'], {
    cwd: new URL('.', root),
    encoding: 'utf8'
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
});
