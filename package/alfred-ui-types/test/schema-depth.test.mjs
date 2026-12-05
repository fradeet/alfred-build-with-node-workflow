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

test('Schema compares nested views and reports invalid placement at the depth boundary', () => {
  const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-schema-depth-'));
  try {
    mkdirSync(join(directory, 'node_modules'));
    symlinkSync(packageDir, join(directory, 'node_modules/alfred-ui-types'), 'dir');
    const config = join(directory, 'tsconfig.json');
    const compile = files => {
      writeFileSync(config, JSON.stringify({ compilerOptions, files }));
      return spawnSync(process.execPath, [compiler, '-p', config, '--pretty', 'false'], { encoding: 'utf8' });
    };

    const files = depths.map(depth => {
      const name = `depth-${depth}.ts`;
      writeFileSync(join(directory, name), depthFixture(depth));
      return name;
    });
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
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
