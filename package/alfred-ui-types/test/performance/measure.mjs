// Usage: node test/performance/measure.mjs /path/to/baseline-package
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { depthFixture, depths } from '../fixtures/schema-depth.mjs';

const require = createRequire(import.meta.url);
const compilerPackage = require.resolve('typescript/package.json');
const compiler = process.env.ALFRED_UI_TEST_TSC
  ? resolve(process.env.ALFRED_UI_TEST_TSC)
  : join(dirname(compilerPackage), JSON.parse(readFileSync(compilerPackage, 'utf8')).bin.tsc);
const current = fileURLToPath(new URL('../..', import.meta.url));
const baseline = resolve(process.argv[2]);
const { compilerOptions } = JSON.parse(readFileSync(join(baseline, 'tsconfig.json'), 'utf8'));
const legacyFiles = ['config.ts', 'actions.ts', 'inference.ts', 'references.ts', 'strict.ts', 'import.mts', 'import.cts'];
const work = mkdtempSync(join(tmpdir(), 'alfred-ui-perf-'));

function measure(config, { recordDepthErrors = false } = {}) {
  const keyNames = ['Files', 'Types', 'Instantiations', 'Memory used', 'Check time', 'Total time'];
  const errors = new Set();
  const diagnostics = Array.from({ length: 3 }, () => {
    const { status, stdout: output, stderr, error } = spawnSync(
      process.execPath, [compiler, '-p', config, '--extendedDiagnostics', '--pretty', 'false'], { encoding: 'utf8' },
    );
    if (error) throw error;
    if (status !== 0) {
      const codes = [...output.matchAll(/: error (TS\d+):/g)].map(match => match[1]);
      if (!recordDepthErrors || !codes.includes('TS2321') || codes.some(code => !['TS2321', 'TS2322'].includes(code))) {
        throw new Error(output + stderr);
      }
      for (const code of codes) errors.add(code);
    }
    return Object.fromEntries(keyNames.map(key => [
      key, Number(output.match(new RegExp(`^${key}: +([0-9.]+)`, 'm'))[1]),
    ]));
  });
  const medians = Object.fromEntries(keyNames.map(key => [
    key, diagnostics.map(sample => sample[key]).sort((a, b) => a - b)[1],
  ]));
  return errors.size ? { ...medians, errors: [...errors].sort() } : medians;
}

function configuration(dir, name, files) {
  const config = join(dir, name + '.json');
  writeFileSync(config, JSON.stringify({ compilerOptions, files }));
  return config;
}

function fixture(count) {
  const groups = [];
  for (let first = 0; first < count; first += 10) {
    const buttons = Array.from({ length: 10 }, (_, index) =>
      `{ type: 'button', id: 'b${first + index}', text: 'Run', events: { action: { type: 'json', src: { update: { ids: { status: { text: 'Done' } } } } } } }`);
    groups.push(`{ layout: 'inline', components: [${buttons.join(',\n')}] }`);
  }
  return `export const ui = { window: { root: { components: [${groups.join(',\n')}] } } } as const satisfies UI;\n`;
}

try {
  const copies = { baseline: join(work, 'baseline'), current: join(work, 'current') };
  cpSync(baseline, copies.baseline, { recursive: true });
  cpSync(current, copies.current, {
    recursive: true,
    filter: src => !['temp', 'node_modules'].some(name => src.startsWith(join(current, name))),
  });
  // Use identical test roots (including the original fixture contents) for this comparison.
  for (const name of legacyFiles) cpSync(join(baseline, 'test', name), join(copies.current, 'test', name));
  const files = legacyFiles.map(name => `test/${name}`);
  const results = {
    legacyBaseline: measure(configuration(copies.baseline, 'legacy', files)),
    legacyCurrent: measure(configuration(copies.current, 'legacy', files)),
    fullCurrent: measure(join(copies.current, 'tsconfig.json')),
    consumers: {},
    depth: {},
    dynamicDepth: {},
  };
  const baselineHasSchema = existsSync(join(copies.baseline, 'schema/index.d.ts'));

  for (const count of [10, 100, 500, 1000]) {
    const sample = fixture(count);
    const variants = [
      ['legacyBaseline', copies.baseline, './index.js', 'AlfredUI'],
      ['legacyCurrent', copies.current, './index.js', 'AlfredUI'],
      ['schema', copies.current, './schema/index.js', 'AlfredUI'],
      ['schemaLocalRules', copies.current, './schema/index.js', 'SchemaAlfredUI'],
    ];
    if (baselineHasSchema) {
      variants.push(['baselineSchemaLocalRules', copies.baseline, './schema/index.js', 'SchemaAlfredUI']);
    }
    results.consumers[count] = {};
    for (const [variant, dir, entry, type] of variants) {
      writeFileSync(join(dir, 'performance-fixture.ts'), `import type { ${type} as UI } from '${entry}';\n${sample}`);
      const config = configuration(dir, 'performance', ['performance-fixture.ts']);
      results.consumers[count][variant] = measure(config);
    }
  }
  for (const [suite, dynamic] of [['depth', false], ['dynamicDepth', true]]) {
    for (const depth of depths) {
      const sample = depthFixture(depth, { entry: './schema/index.js', dynamic });
      results[suite][depth] = {};
      for (const [variant, dir] of Object.entries(copies)) {
        if (variant === 'baseline' && !baselineHasSchema) continue;
        writeFileSync(join(dir, 'depth-fixture.ts'), sample);
        const config = configuration(dir, 'depth', ['depth-fixture.ts']);
        results[suite][depth][variant] = measure(config, { recordDepthErrors: variant === 'baseline' });
      }
    }
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  rmSync(work, { recursive: true, force: true });
}
