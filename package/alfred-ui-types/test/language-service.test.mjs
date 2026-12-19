import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { API } from 'typescript/unstable/sync';

const packageDir = fileURLToPath(new URL('..', import.meta.url));

test('Schema guides completion, reports property documentation, and locates invalid fields', () => {
  const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-language-service-'));
  const source = join(directory, 'editor.mts');
  const config = join(directory, 'tsconfig.json');
  const cases = [
    ["({ type: '‸' } satisfies Component)", ['button', 'dataview', 'view', 'template']],
    ["({ type: 'button', ‸ } satisfies Button)", ['text', 'bordered', 'bordershape']],
    ["({ type: 'button', bordershape: '‸' } satisfies Button)", ['auto', 'circle', 'capsule']],
    ["({ layout: '‸' } satisfies LayoutProperties)", ['stack', 'border', 'inline', 'flex']],
    ["({ layout: 'inline', ‸ } satisfies LayoutProperties)", ['direction']],
    ["({ components: [{ type: '‸' }] } satisfies Component)", ['button', 'label']],
    ["({ type: 'button', events: { action: { type: '‸' } } } satisfies Button)", ['script', 'log', 'json']],
    ["({ type: '{var:kind}', ‸ } satisfies Component)", ['text', 'src', 'components']],
    ["({ ‸ } satisfies JSONActions)", ['update', 'insert', 'finish']],
    ["({ update: { ‸ } } satisfies JSONActions)", ['ids', 'relayout']],
  ];
  const offsets = [];
  let code = "import type { Button, Component, JSONActions, LayoutProperties } from 'alfred-ui-types/schema';\n";
  for (const [snippet] of cases) {
    offsets.push(code.length + snippet.indexOf('‸'));
    code += snippet.replace('‸', '') + ';\n';
  }
  code += 'declare const hover: Button;\n';
  const hoverPosition = code.length + 'hover.'.length;
  code += 'hover.bordered;\n';
  const typoPosition = code.length + "({ type: 'button', ".length;
  code += "({ type: 'button', bordred: true } satisfies Button);\n";

  mkdirSync(join(directory, 'node_modules'));
  symlinkSync(packageDir, join(directory, 'node_modules/alfred-ui-types'), 'dir');
  writeFileSync(source, code);
  writeFileSync(config, JSON.stringify({
    compilerOptions: { target: 'ESNext', module: 'NodeNext', strict: true, exactOptionalPropertyTypes: true, types: [] },
    files: ['editor.mts'],
  }));
  const api = new API();
  try {
    using snapshot = api.updateSnapshot({ openProjects: [config] });
    const project = snapshot.getProject(config);
    assert.ok(project);
    for (const [index, [snippet, expected]] of cases.entries()) {
      const info = project.checker.getCompletionsAtPosition(source, offsets[index]);
      const names = new Set(info?.entries.map(entry => entry.name.replace(/\?$/, '')));
      for (const name of expected) assert.ok(names.has(name), `${snippet}: missing ${name} from [${[...names]}]`);
    }
    const bordered = project.checker.getSymbolAtPosition(source, hoverPosition + 1);
    assert.ok(bordered);
    assert.match(bordered.getDocumentationComment(project.checker), /默认 true/);
    const type = project.checker.getTypeOfSymbol(bordered);
    assert.match(project.checker.typeToString(type), /boolean/);
    assert.ok(project.program.getSemanticDiagnostics(source).some(diagnostic =>
      diagnostic.pos === typoPosition && [2353, 2561].includes(diagnostic.code) && /bordred/.test(diagnostic.text)));
  } finally {
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
