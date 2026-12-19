import { build } from 'esbuild';
import { Formatter } from 'fracturedjsonjs';
import { chmod, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/ui.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'workflow/jtokener-manager.alfredui');
await mkdir(join(output, 'scripts'), { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: { cli: 'src/cli.ts', ui: 'src/ui-cli.ts' }, bundle: true,
  outdir: join(output, 'scripts'), outExtension: { '.js': '.mjs' },
  platform: 'node', target: 'node24', format: 'esm',
  // pg contains CommonJS imports of Node built-ins. Supply require in the ESM
  // bundle; the optional native driver is not required for normal pg usage.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  external: ['pg-native'],
  legalComments: 'eof', write: false, metafile: true,
});
for (const bundle of result.outputFiles) {
  const cliPath = join(output, 'scripts', basename(bundle.path));
  await writeFile(`${cliPath}.tmp`, bundle.contents, { mode: 0o755 });
  await chmod(`${cliPath}.tmp`, 0o755);
  await rename(`${cliPath}.tmp`, cliPath);
}
const uiJson = new Formatter().Serialize(ui);
if (uiJson === undefined) throw new Error('UI serialization produced no JSON');
await writeFile(join(output, 'ui.json.tmp'), uiJson);
await rename(join(output, 'ui.json.tmp'), join(output, 'ui.json'));
// Include licenses for the actual bundled dependency graph, including pg's
// transitive packages, rather than maintaining a list of only direct imports.
const packages = new Map<string, { directory: string; name: string; version: string }>();
const directories = new Set(Object.keys(result.metafile.inputs)
  .filter(input => input.includes('node_modules/')).map(input => dirname(resolve(root, input))));
for (let directory of directories) {
  while (directory !== dirname(directory)) {
    if (packages.has(directory)) break;
    try {
      const metadata = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
      if (metadata.name) {
        packages.set(directory, { directory, name: metadata.name, version: metadata.version });
        break;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    directory = dirname(directory);
  }
}
const notices: string[] = [];
for (const metadata of [...packages.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const files = (await readdir(metadata.directory)).filter(name => /^licen[cs]e(?:[.-].*)?$/i.test(name)).sort();
  const licenses = await Promise.all(files.map(name => readFile(join(metadata.directory, name), 'utf8')));
  // Some packages (for example pg-types) ship the license in their README.
  if (!licenses.length) {
    const readme = await readFile(join(metadata.directory, 'README.md'), 'utf8');
    const start = readme.search(/^#{1,6}\s+licen[cs]e\b/im);
    if (start < 0) throw new Error(`Missing license for bundled package: ${metadata.name}`);
    licenses.push(readme.slice(start).split(/\n(?=#{1,6}\s)/)[0]!);
  }
  notices.push(`${metadata.name} ${metadata.version}\n${licenses.join('\n').trimEnd()}`);
}
await writeFile(join(root, 'workflow/THIRD_PARTY_LICENSES.txt'), `${notices.join('\n\n')}\n`);
console.log('Built workflow/jtokener-manager.alfredui/');
