import { build } from 'esbuild';
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/ui.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'workflow/bangumi-search.alfredui');
await mkdir(join(output, 'scripts'), { recursive: true });
const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/cli.ts'],
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  legalComments: 'eof',
  write: false,
});
const bundle = result.outputFiles[0];
if (!bundle) throw new Error('No CLI output');
// Publish atomically so Alfred never reads a partially written file.
await writeFile(join(output, 'scripts/cli.mjs.tmp'), bundle.contents, { mode: 0o755 });
await chmod(join(output, 'scripts/cli.mjs.tmp'), 0o755);
await rename(join(output, 'scripts/cli.mjs.tmp'), join(output, 'scripts/cli.mjs'));
await writeFile(join(output, 'ui.json.tmp'), `${JSON.stringify(ui, null, 2)}\n`);
await rename(join(output, 'ui.json.tmp'), join(output, 'ui.json'));

const notices: string[] = [];
for (const name of ['commander', 'ky', 'zod']) {
  const directory = join(root, 'node_modules', name);
  let license: string;
  try {
    license = await readFile(join(directory, 'LICENSE'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    license = await readFile(join(directory, 'license'), 'utf8');
  }
  notices.push(`${name}\n${license}`);
}
await writeFile(join(root, 'workflow/THIRD_PARTY_LICENSES.txt'), `${notices.join('\n\n')}\n`);

console.log('Built workflow/bangumi-search.alfredui/');
