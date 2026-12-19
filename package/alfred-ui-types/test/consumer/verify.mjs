// Usage: node test/consumer/verify.mjs /path/to/package.tgz /path/to/typescript/bin/tsc [...]
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { depthFixture, depths, invalidDepthFixture } from '../fixtures/schema-depth.mjs';

const tests = fileURLToPath(new URL('..', import.meta.url));
const [archive, ...compilers] = process.argv.slice(2).map(value => resolve(value));
assert.ok(archive && compilers.length, 'Pass a tarball and at least one compiler');
const directory = mkdtempSync(join(tmpdir(), 'alfred-ui-consumer-'));
const run = (file, args) => execFileSync(file, args, { cwd: directory, encoding: 'utf8' });
const manifest = { name: 'alfred-ui-external-consumer', private: true };
writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest));
run('npm', ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
  '--cache', join(directory, 'npm-cache'), archive]);
const installed = join(directory, 'node_modules/alfred-ui-types');
const installedManifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
assert.deepEqual(installedManifest.dependencies ?? {}, {});
assert.deepEqual(installedManifest.exports['./schema'], { types: './schema/index.d.ts' });
assert.deepEqual(installedManifest.exports['./context'], { types: './context/index.d.ts' });
const contents = readdirSync(installed, { recursive: true, withFileTypes: true });
for (const file of contents.filter(item => item.isFile())) {
  assert.match(file.name, /^(index\.js|package\.json|LICENSE|.+\.md|.+\.d\.ts)$/);
  if (file.name.endsWith('.js')) assert.equal(file.parentPath, installed);
}

for (const ext of ['mts', 'cts']) {
  cpSync(join(tests, 'schema/composition.ts'), join(directory, `schema.${ext}`));
  cpSync(join(tests, `import.${ext}`), join(directory, `legacy.${ext}`));
  cpSync(join(tests, 'schema/entry.ts'), join(directory, `entries.${ext}`));
}
const schemaFixtures = ['local', 'official', 'protocol', 'query', 'enums', 'dynamic'];
for (const name of schemaFixtures) {
  cpSync(join(tests, `schema/${name}.ts`), join(directory, `${name}.ts`));
}
for (const depth of depths) {
  for (const dynamic of [false, true]) {
    const name = dynamic ? `dynamic-depth-${depth}` : `depth-${depth}`;
    writeFileSync(join(directory, name + '.ts'), depthFixture(depth, { dynamic }));
    schemaFixtures.push(name);
  }
}
writeFileSync(join(directory, 'invalid-depth.ts'), invalidDepthFixture());
schemaFixtures.push('invalid-depth');
cpSync(join(tests, 'runtime.test.mjs'), join(directory, 'runtime.test.mjs'));
const examples = [];
for (const document of ['README', 'REFERENCE']) {
  const markdown = readFileSync(join(installed, document + '.md'), 'utf8');
  for (const [index, match] of [...markdown.matchAll(/^```ts\n([\s\S]*?)^```$/gm)].entries()) {
    const name = `${document.toLowerCase()}-${index + 1}.mts`;
    const usesSchemaOnly = document === 'README' && index < 2;
    const body = match[1];
    assert.match(body, /from 'alfred-ui-types/);
    writeFileSync(join(directory, name), body);
    examples.push({ name, usesSchemaOnly });
  }
}
assert.equal(examples.length, 5);
console.log(run(process.execPath, ['--test', 'runtime.test.mjs']));
for (const subpath of ['schema', 'context']) {
  run(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createRequire } from 'node:module';
    const specifier = 'alfred-ui-types/${subpath}';
    await assert.rejects(import(specifier), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
    assert.throws(() => createRequire(import.meta.url)(specifier), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
  `]);
}
const options = {
  target: 'ESNext', module: 'NodeNext', moduleResolution: 'NodeNext',
  types: [], strict: true, exactOptionalPropertyTypes: true, skipLibCheck: false, outDir: 'out',
};
const schema = [
  'schema.mts', 'schema.cts', ...schemaFixtures.map(name => name + '.ts'),
  ...examples.filter(example => example.usesSchemaOnly).map(example => example.name),
];
const mixed = [
  'legacy.mts', 'legacy.cts', 'entries.mts', 'entries.cts',
  ...examples.filter(example => !example.usesSchemaOnly).map(example => example.name),
];
const bundlerOptions = { ...options, module: 'ESNext', moduleResolution: 'Bundler', noEmit: true };
const variants = [
  ['schema', schema, options],
  ['mixed', mixed, { ...options, noEmit: true }],
  ['schema/bundler', ['schema.mts'], bundlerOptions],
  ['mixed/bundler', ['legacy.mts', 'entries.mts'], bundlerOptions],
];
let failed = false;
for (const compiler of compilers) {
  const version = run(process.execPath, [compiler, '--version']).trim();
  for (const [name, files, compilerOptions] of variants) {
    writeFileSync(join(directory, 'tsconfig.json'), JSON.stringify({ compilerOptions, files }));
    const result = spawnSync(process.execPath, [compiler, '-p', 'tsconfig.json'], { cwd: directory, encoding: 'utf8' });
    console.log(`${version} ${name}: exit ${result.status}`);
    if (result.status !== 0) {
      failed = true;
      console.log(result.error ?? result.stderr + result.stdout);
    } else if (name === 'schema') {
      for (const file of [
        'schema.mjs', 'schema.cjs', ...schemaFixtures.map(name => name + '.js'),
        ...examples.filter(example => example.usesSchemaOnly).map(example => example.name.replace(/\.mts$/, '.mjs')),
      ]) {
        assert.doesNotMatch(readFileSync(join(directory, 'out', file), 'utf8'), /['"]alfred-ui-types/);
      }
      run(process.execPath, ['out/schema.mjs']);
      run(process.execPath, ['out/schema.cjs']);
    }
  }
}
console.log(`External project: ${directory}`);
process.exitCode = Number(failed);
