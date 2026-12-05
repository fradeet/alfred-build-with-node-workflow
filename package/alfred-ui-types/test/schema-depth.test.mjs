import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { depthFixture, depths, invalidDepthFixture } from './fixtures/schema-depth.mjs';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const { compilerOptions } = JSON.parse(readFileSync(join(packageDir, 'tsconfig.json'), 'utf8'));
const require = createRequire(import.meta.url);
const compiler = process.env.ALFRED_UI_TEST_TSC ?? join(dirname(require.resolve('typescript/package.json')), 'bin/tsc');

function dynamicBorderFixture(child) {
  return `import type { SchemaAlfredUI } from 'alfred-ui-types/schema';
export const ui = { window: { root: { type: '{var:kind}', components: [
  { layout: 'border', components: [${child}] },
] } } } as const satisfies SchemaAlfredUI;
`;
}

test('Schema checks depth boundaries and reports missing placement beneath a dynamic kind', () => {
  const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-schema-depth-'));
  try {
    mkdirSync(join(directory, 'node_modules'));
    symlinkSync(packageDir, join(directory, 'node_modules/alfred-ui-types'), 'dir');
    const config = join(directory, 'tsconfig.json');
    const compile = files => {
      writeFileSync(config, JSON.stringify({ compilerOptions, files }));
      return spawnSync(process.execPath, [compiler, '-p', config, '--pretty', 'false'], { encoding: 'utf8' });
    };

    const files = depths.flatMap(depth => [false, true].map(dynamic => {
      const name = dynamic ? `dynamic-depth-${depth}.ts` : `depth-${depth}.ts`;
      writeFileSync(join(directory, name), depthFixture(depth, { dynamic }));
      return name;
    }));
    writeFileSync(join(directory, 'fixed.ts'), dynamicBorderFixture("{ type: 'button', constraints: { region: 'top' } }"));
    files.push('fixed.ts');
    const positive = compile(files);
    assert.equal(positive.status, 0, positive.error?.message ?? (positive.stdout + positive.stderr));

    writeFileSync(join(directory, 'invalid.ts'), invalidDepthFixture({ expectedErrors: false }));
    const negative = compile(['invalid.ts']);
    assert.ok(negative.status === 1 || negative.status === 2, negative.error?.message ?? (negative.stdout + negative.stderr));
    const errors = [...negative.stdout.matchAll(/invalid\.ts\((\d+),\d+\): error TS(\d+):/g)];
    assert.deepEqual(errors.map(error => error[1]), ['2', '3'], negative.stdout);
    for (const error of errors) assert.match(error[2], /^(2322|1360)$/, negative.stdout);
    const [border, flex] = errors.map((error, index) => negative.stdout.slice(error.index, errors[index + 1]?.index));
    assert.match(border, /constraints.*missing|ChildConstraints<"border">/);
    assert.match(flex, /grid|ChildConstraints<"flex">/);
    assert.doesNotMatch(negative.stdout, /TS2321|TS2589|TS2590/);

    writeFileSync(join(directory, 'original.ts'), dynamicBorderFixture("{ type: 'button' }"));
    const original = compile(['original.ts']);
    assert.ok(original.status === 1 || original.status === 2, original.error?.message ?? (original.stdout + original.stderr));
    const diagnostic = [...original.stdout.matchAll(/original\.ts\((\d+),\d+\): error TS(\d+):/g)];
    assert.deepEqual(diagnostic.map(error => [error[1], error[2]]), [['3', '2322']], original.stdout);
    assert.match(original.stdout, /Property 'constraints' is missing[^\n]+button[^\n]+ChildConstraints<"border">/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
