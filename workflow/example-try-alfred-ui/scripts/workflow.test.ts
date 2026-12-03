import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';

// Test a standalone copy without access to workspace dependencies or source files.
const root = new URL('../', import.meta.url);
const temporary = mkdtempSync(join(tmpdir(), 'try-alfred-ui-'));
const runtime = join(temporary, 'workflow');
cpSync(new URL('workflow/', root), runtime, { recursive: true });
after(() => rmSync(temporary, { recursive: true, force: true }));
const environment = { PATH: '/usr/bin:/bin' };

function invoke(name: string, args: string[], original = false) {
  const path = original
    ? fileURLToPath(new URL(`original/try.alfredui/scripts/${name}`, root))
    : join(runtime, 'try.alfredui/scripts', name);
  return spawnSync(original ? '/usr/bin/osascript' : path,
    original ? ['-l', 'JavaScript', path, ...args] : args,
    { cwd: temporary, env: environment, encoding: 'utf8' });
}

function run(name: string, args: string[], original = false) {
  const result = invoke(name, args, original);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout.trim() ? JSON.parse(result.stdout) : undefined;
}

test('render matches original for editing, formatting, layouts and window roots', () => {
  for (const args of [
    ['0', '0', 'auto', 'not JSON'],
    ['1', '0', 'auto', ''],
    ['1', '0', 'auto', '{'],
    ['1', '0', 'auto', '{"type":"label","text":"你好\npreview"}'],
    ['1', '0', 'auto', '{"type":"view","components":[]}'],
    ['1', '0', 'auto', '{"components":[]}'],
    ['1', '0', 'auto', '{"window":{"root":{"type":"label","text":"root"}}}'],
    ['1', '0', 'fit', '{"type":"label"}'],
    ['1', '0', 'centre', '{"type":"view"}'],
    ['0', '1', 'auto', '{"z":1,"a":2}'],
    ['1', '0', 'auto', '{"type":"label",}'],
    ['0', '1', 'auto', '{"type":"label",}'],
  ]) {
    assert.deepEqual(run('render', args), run('render', args, true), JSON.stringify(args));
  }
});

test('non-component JSON returns feedback instead of crashing the renderer', () => {
  for (const input of ['null', 'false', '1', '[]', '{"window":{"root":true}}']) {
    const output = run('render', ['1', '0', 'auto', input]);
    assert.equal(output.update.ids.TryAlfredUI_renderArea.components[0].text, 'Invalid JSON');
  }
});

test('settings match original for all toolbar states', () => {
  for (const flag of ['0', '1']) {
    assert.deepEqual(run('settings-buttons', ['fliprender', flag]),
      run('settings-buttons', ['fliprender', flag], true));
    for (const constraint of ['auto', 'fit', 'centre']) {
      for (const args of [['setall', flag, constraint], ['setconstraint', constraint]]) {
        assert.deepEqual(run('settings-buttons', args), run('settings-buttons', args, true));
      }
    }
  }
});

test('preload preserves the supplied JSON including trailing commas', context => {
  const probe = invoke('init-editor', ['{"type":"label"}']);
  if (probe.status !== 0 && probe.stderr.includes('NSPasteboard')) {
    context.skip('Sandbox cannot access NSPasteboard; run outside the sandbox for clipboard checks');
    return;
  }
  for (const input of ['{"type":"label","text":"input"}', '{"type":"view",}']) {
    assert.deepEqual(run('init-editor', [input]), run('init-editor', [input], true));
    assert.equal(run('init-editor', [input]).update.ids.TryAlfredUI_writeArea.text, input);
  }
});

test('generated UI preserves original configuration and all script paths resolve', () => {
  const ui = JSON.parse(readFileSync(join(runtime, 'try.alfredui/ui.json'), 'utf8'));
  const original = JSON.parse(readFileSync(new URL('original/try.alfredui/ui.json', root), 'utf8'));
  const events = JSON.parse(readFileSync(new URL('original/try.alfredui/components/window_events.json', root), 'utf8'));
  original.window.root.events = events;
  original.variablesconfig.TryAlfredUI_live_render.default = '1';
  events[2].action = { type: 'json', src: events[2].action };
  assert.deepEqual(ui, original);

  function visit(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    if ('type' in value && value.type === 'script' && 'src' in value) {
      assert.equal(typeof value.src, 'string');
      const script = readFileSync(join(runtime, 'try.alfredui', String(value.src)), 'utf8');
      assert.ok(script.startsWith('#!/usr/bin/osascript -l JavaScript\n'));
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit(ui);
  assert.deepEqual(readFileSync(join(runtime, 'info.plist')), readFileSync(new URL('original/info.plist', root)));
});
