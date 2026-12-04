import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { defineUI, defineActions } from 'alfred-ui-types';

const require = createRequire(import.meta.url);

test('ESM and CommonJS expose the same helper', () => {
  assert.equal(require('alfred-ui-types').defineUI, defineUI);
  assert.equal(require('alfred-ui-types').defineActions, defineActions);
});

test('checking preserves configuration identity, mutability and JSON output', () => {
  const ui = { window: { root: { type: 'label', text: 'Hello' } } };
  const before = JSON.stringify(ui);
  assert.equal(defineUI(ui), ui);
  assert.equal(defineUI.withReferences()(ui), ui);
  assert.equal(defineUI.withContract()(ui), ui);
  assert.equal(JSON.stringify(ui), before);
  assert.equal(Object.isFrozen(ui), false);
  assert.equal(Object.isFrozen(ui.window.root), false);
});

test('command checking keeps identity, key order and serialized protocol unchanged', () => {
  const commands = { update: { ids: { inserted: { text: 'Ready' } } },
    insert: { ids: { content: [{ type: 'label', id: 'inserted' }] } } };
  const before = JSON.stringify(commands);
  const result = defineActions()(commands);
  assert.equal(result, commands);
  assert.equal(JSON.stringify(result), before);
  assert.deepEqual(Object.keys(result), ['update', 'insert']);
  assert.equal(Object.isFrozen(result), false);
});
