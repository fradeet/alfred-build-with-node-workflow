import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { defineUI } from 'alfred-ui-types';

const require = createRequire(import.meta.url);

test('ESM and CommonJS expose the same helper', () => {
  assert.equal(require('alfred-ui-types').defineUI, defineUI);
});

test('checking preserves configuration identity, mutability and JSON output', () => {
  const ui = { window: { root: { type: 'label', text: 'Hello' } } };
  const before = JSON.stringify(ui);
  assert.equal(defineUI(ui), ui);
  assert.equal(defineUI.withReferences()(ui), ui);
  assert.equal(JSON.stringify(ui), before);
  assert.equal(Object.isFrozen(ui), false);
  assert.equal(Object.isFrozen(ui.window.root), false);
});
