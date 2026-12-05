import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const typescript = require.resolve('typescript/package.json');
const compiler = resolve(dirname(typescript), JSON.parse(readFileSync(typescript, 'utf8')).bin.tsc);

test('compiler errors identify the field, path and reason without asking for another argument', () => {
  const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-diagnostics-'));
  try {
    mkdirSync(join(directory, 'node_modules'));
    symlinkSync(fileURLToPath(new URL('../', import.meta.url)), join(directory, 'node_modules/alfred-ui-types'), 'dir');
    const cases = [
      {
        source: "defineUI({ window: { root: { type: 'button', txet: 'Typo' } } });",
        field: 'txet:', path: 'window.root.txet', reason: 'Unknown property',
      },
      {
        source: "defineUI({ window: { root: { type: 'checkbox', events: { action: { type: 'log', args: '{value:self.noSuchGetter}' } } } } });",
        field: 'args:', path: 'window.root.events.action.args', reason: 'Invalid getter reference',
      },
      {
        source: "defineUI({ window: { root: { events: { action: { type: 'function', src: 'missing', args: 'reload' } } } } });",
        field: 'src:', path: 'window.root.events.action.src', reason: 'Unknown component ID',
      },
      {
        source: "defineUI({ window: { root: { type: 'picker', id: 'fruit', events: { action: { type: 'function', src: 'fruit', args: 'reload' } } } } });",
        field: 'args:', path: 'window.root.events.action.args', reason: 'Unsupported function',
      },
      {
        source: "defineUI({ window: { root: { layout: 'border', components: [{ type: 'label', text: 'No region' }] } } });",
        field: "{ type: 'label'", path: 'window.root.components.0.constraints', reason: 'Missing required property',
      },
      {
        source: "defineUI({ variablesconfig: { theme: { persist: true } }, window: { root: {} } });",
        field: 'persist:', path: 'variablesconfig.theme.persist', reason: 'persist: true requires bundleid',
      },
      {
        source: "defineUI({ templates: { heading: { type: 'label', text: '{param:title}' } }, window: { root: { type: 'template', src: 'heading' } } });",
        field: 'root:', path: 'window.root.params', reason: 'Missing required property',
      },
      {
        source: "defineUI({ window: { root: { type: 'template', src: 'missing' } } });",
        field: 'src:', path: 'window.root.src', reason: 'Unknown or invalid template',
      },
      {
        source: "defineUI.withReferences<{ browser: { type: 'webkitview' } }>()({ window: { root: { events: { action: { type: 'function', src: 'browser', args: 'selectnext' } } } } });",
        field: 'args:', path: 'window.root.events.action.args', reason: 'Unsupported function',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'label'; id: 'title' } } }>>()({ update: { ids: { missing: { text: 'x' } } } });",
        field: 'missing:', path: 'update.ids.missing', reason: 'Unknown target',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'picker'; id: 'fruit'; items: readonly [{ value: 'a' }] } } }>>()({ functions: { ids: { fruit: 'reload' } } });",
        field: 'fruit:', path: 'functions.ids.fruit', reason: 'Unsupported component function',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'checkbox'; id: 'toggle' } } }, { variables: { mode: string } }>>()({ update: { ids: { toggle: { checked: '{var:mode}' } } } });",
        field: 'checked:', path: 'update.ids.toggle.checked', reason: 'Resolved value does not match',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { id: 'root'; components: readonly [{ type: 'label'; id: 'old' }] } } }>>()({ remove: { ids: 'old' }, finish: { args: ['{value:old.text}'] } });",
        field: "'{value:old.text}'", path: 'finish.args.0', reason: 'invalid getter',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'label'; id: 'old' } } }, { variables: { retain: number } }>>()({ replace: { retainids: '{var:retain}', ids: { old: { type: 'textarea' } } } });",
        field: 'retainids:', path: 'replace.retainids', reason: 'must be boolean',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { id: 'panel'; layout: 'border' } } }>>()({ update: { ids: { panel: { components: [{ type: 'label' }] } } } });",
        field: "{ type: 'label' }", path: 'update.ids.panel.components.0.constraints', reason: 'parent layout',
      },
      {
        source: "defineUI.withContract<{ variables: { background: number } }>()({ window: { root: { events: { action: { type: 'script', src: 'run.js', async: '{var:background}' } } } } });",
        field: 'async:', path: 'window.root.events.action.async', reason: 'Resolved value does not match',
      },
      {
        source: "defineActions<StateOf<{ window: { id: 'main'; root: { type: 'textarea'; id: 'editor' } } }>>()({ functions: { ids: { main: '{var:external}', editor: 'zoom' } } });",
        field: 'editor:', path: 'functions.ids.editor', reason: 'Unsupported component function',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'textarea'; id: 'editor' } } }>>()({ functions: { ids: { editor: ['{var:external}', 'zoom'] } } });",
        field: 'editor:', path: 'functions.ids.editor', reason: 'Unsupported component function',
      },
      {
        source: "defineActions<StateOf<{ window: { root: {} } }, { variables: {} }>>()({ finish: '{var:missing}' });",
        field: 'finish:', path: 'finish', reason: 'Unknown placeholder',
      },
      {
        source: "defineUI({ window: { root: { type: 'picker', items: [], selected: 'apple' } } });",
        field: 'selected:', path: 'window.root.selected', reason: 'Selection is not an initial picker option',
      },
      {
        source: "defineUI({ templates: { toggle: { type: 'checkbox', checked: '{param:on}' } }, window: { root: { type: 'template', src: 'toggle', params: { on: { bad: true } } } } });",
        field: "src: 'toggle'", path: 'window.root.src', reason: 'Unknown or invalid template',
      },
      {
        source: "defineUI.withContract<{ variables: { flag: string } }>()({ window: { root: {}, blur: '{var:flag}' } });",
        field: 'blur:', path: 'window.blur', reason: 'Resolved value does not match',
      },
      {
        source: "defineUI.withContract<{ variables: { bad: number } }>()({ window: { root: { type: 'dataview', data: { src: [] }, cell: { root: { type: 'label', id: 'title' }, selected: '{var:bad}' } } } });",
        field: 'selected:', path: 'window.root.cell.selected', reason: 'Invalid cell binding path or value',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'dataview'; id: 'list'; data: { src: readonly [] } } } }, { variables: { bad: number }; rows: { list: { uid: string; category: string } } }>>()({ update: { ids: { list: { data: { modify: { insert: { src: ['{var:bad}'] } } } } } } });",
        field: "'{var:bad}'", path: 'update.ids.list.data.modify.insert.src.0', reason: 'Row does not match its contract',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'picker'; id: 'p'; items: readonly [{ value: 'a' }] } } }>>()({ update: { ids: { p: { selected: 'missing' } } } });",
        field: 'selected:', path: 'update.ids.p.selected', reason: 'Selection is not a post-update picker option',
      },
      {
        source: "defineActions<StateOf<{ window: { root: {} } }, { variables: { foo: string } }>>()({ pulse: { args: ['prefix-{var:foo}'] } });",
        field: "'prefix-{var:foo}'", path: 'pulse.args.0', reason: 'unavailable processing stage',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'label'; id: 'label' } } }>>()({ update: { ids: { label: '{var:external}', missing: { text: 'bad' } } } });",
        field: 'missing:', path: 'update.ids.missing', reason: 'Unknown target',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'label'; id: 'label' } } }, { variables: {} }>>()({ update: { ids: { label: '{var:missing}' } } });",
        field: 'label:', path: 'update.ids.label', reason: 'Unknown placeholder',
      },
      {
        source: "defineActions<StateOf<{ window: { root: {} } }, { variables: { bad: number } }>>()({ copy: { src: '{var:bad}' } });",
        field: 'src:', path: 'copy.src', reason: 'Resolved value does not match',
      },
      {
        source: "defineUI.withContract<{ variables: { bad: number } }>()({ window: { root: '{var:bad}' } });",
        field: 'root:', path: 'window.root', reason: 'Resolved value does not match',
      },
      {
        source: "defineActions<StateOf<{ window: { root: { type: 'label'; id: 'label' } } }>>()({ popupmenu: { src: 'label', menu: [{ action: { type: 'log', args: '{value:label.missing}' } }] } });",
        field: 'args:', path: 'popupmenu.menu.0.action.args', reason: 'invalid getter',
      },
      {
        source: "defineActions<StateOf<{ window: { root: {} } }, { variables: { multi: true; selection: string } }>>()({ opendialog: { multiselect: '{var:multi}', setvariable: 'selection' } });",
        field: 'setvariable:', path: 'opendialog.setvariable', reason: 'Selection type does not match',
      },
    ];
    writeFileSync(join(directory, 'probe.mts'), ["import { defineUI, defineActions, type StateOf } from 'alfred-ui-types';", ...cases.map(value => value.source)].join('\n'));
    writeFileSync(join(directory, 'tsconfig.json'), JSON.stringify({
      compilerOptions: { strict: true, exactOptionalPropertyTypes: true, noEmit: true,
        target: 'ESNext', module: 'NodeNext', moduleResolution: 'NodeNext', types: [] },
      files: ['probe.mts'],
    }));
    const result = spawnSync(process.execPath, [compiler, '-p', join(directory, 'tsconfig.json'), '--pretty', 'false', '--noErrorTruncation'], {
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 1, result.error?.message ?? result.stderr);
    assert.doesNotMatch(result.stdout, /TS2554|TS2589/);
    const headers = [...result.stdout.matchAll(/^[^\n]*probe\.mts\(\d+,\d+\): error TS\d+:/gm)];
    const errors = headers.map((header, index) => result.stdout.slice(header.index, headers[index + 1]?.index));
    for (const [index, { source, field, path, reason }] of cases.entries()) {
      const location = `probe.mts(${index + 2},${source.indexOf(field) + 1}): error`;
      const error = errors.find(value => value.includes(location));
      assert.ok(error, `Expected error at ${location}\n${result.stdout}`);
      assert.ok(error.includes(path), error);
      assert.ok(error.includes(reason), error);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
