import { build } from 'esbuild';
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/ui.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'workflow/jtokener-manager.alfredui');
await mkdir(join(output, 'scripts'), { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: ['src/cli.ts'], bundle: true,
  platform: 'node', target: 'node24', format: 'esm',
  legalComments: 'eof', write: false,
});
const bundle = result.outputFiles[0];
if (!bundle) throw new Error('No CLI output');
const cliPath = join(output, 'scripts/cli.mjs');
await writeFile(`${cliPath}.tmp`, bundle.contents, { mode: 0o755 });
await chmod(`${cliPath}.tmp`, 0o755);
await rename(`${cliPath}.tmp`, cliPath);
await writeFile(join(output, 'ui.json.tmp'), `${JSON.stringify(ui, null, 2)}\n`);
await rename(join(output, 'ui.json.tmp'), join(output, 'ui.json'));
const notices: string[] = [];
for (const name of ['commander', 'postgres']) {
  const directory = join(root, 'node_modules', name);
  if (name === 'postgres') {
    // The published postgres package declares Unlicense but ships no license
    // file. It has no required attribution; retain its declared metadata.
    const metadata = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
    if (metadata.license !== 'Unlicense') throw new Error('Review the postgres license before bundling.');
    notices.push(`postgres ${metadata.version}\nLicense: Unlicense\nSource: https://github.com/porsager/postgres`);
  } else {
    notices.push(`${name}\n${await readFile(join(directory, 'LICENSE'), 'utf8')}`);
  }
}
await writeFile(join(root, 'workflow/THIRD_PARTY_LICENSES.txt'), `${notices.join('\n\n')}\n`);
console.log('Built workflow/jtokener-manager.alfredui/');
