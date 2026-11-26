import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeCommandRecord } from '../src/sw/validation.js';

const minimal = { name: 'ok', id: 'demo.ok', code: 'async function main() {}' };

test('discards any top-level world when normalizing a command', () => {
  const normalized = normalizeCommandRecord(minimal, 100);
  assert.equal(Object.hasOwn(normalized, 'world'), false);
  for (const world of ['user_script', 'main', '', null, { legacy: true }]) {
    assert.deepEqual(normalizeCommandRecord({ ...minimal, world }, 100), normalized);
  }
});

test('validates dependency worlds independently from the command world', () => {
  const normalize = (entry) => normalizeCommandRecord({ ...minimal, requires: [entry] }).requires[0];
  const script = { kind: 'script', url: 'https://example.com/lib.js' };
  assert.deepEqual(normalize(script), script);
  for (const kind of ['script', 'module']) {
    const entry = { ...script, kind, world: 'main' };
    assert.deepEqual(normalize(entry), entry);
  }
  const module = { ...script, kind: 'module', world: 'user_script' };
  assert.deepEqual(normalize(module), module);
  assert.throws(() => normalize({ ...script, world: 'user_script' }), { code: 'INVALID_REQUIRE' });
  assert.throws(() => normalize({ ...script, world: 'other' }), { code: 'INVALID_WORLD' });
});

test('defaults command version to 1 when omitted', () => {
  const command = normalizeCommandRecord({
    schemaVersion: 1,
    name: 'ok',
    id: 'demo.ok',
    world: 'user_script',
    code: 'async function main() { return 42; }'
  }, 1760100000000);

  assert.equal(command.version, '1');
});

test('preserves command version as a string', () => {
  const command = normalizeCommandRecord({
    schemaVersion: 1,
    name: 'ok',
    id: 'demo.ok',
    version: 7,
    world: 'user_script',
    code: 'async function main() { return 42; }'
  }, 1760100000000);

  assert.equal(command.version, '7');
});

test('defaults showOverlay to true when omitted', () => {
  const command = normalizeCommandRecord({
    schemaVersion: 1,
    name: 'ok',
    id: 'demo.ok',
    world: 'user_script',
    code: 'async function main() { return 42; }'
  }, 1760100000000);

  assert.equal(command.showOverlay, true);
});

test('preserves explicit showOverlay false', () => {
  const command = normalizeCommandRecord({
    schemaVersion: 1,
    name: 'ok',
    id: 'demo.ok',
    world: 'user_script',
    showOverlay: false,
    code: 'async function main() { return 42; }'
  }, 1760100000000);

  assert.equal(command.showOverlay, false);
});
