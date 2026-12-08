// Fails the run if no other test files are found, so an empty suite is never a pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

test('at least one other test file exists', () => {
  const files = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.js') && !f.startsWith('zero-tests'));
  assert.ok(files.length > 0, 'no test files found in tests/');
});
