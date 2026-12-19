import { build } from 'esbuild';
import { chmod, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/ui.ts';

const root = new URL('../', import.meta.url);
const output = new URL('workflow/chatwindow.alfredui/', root);
await mkdir(new URL('scripts/', output), { recursive: true });
const result = await build({
  absWorkingDir: fileURLToPath(root), entryPoints: ['src/cli.ts'], bundle: true,
  platform: 'node', target: 'node24', format: 'esm', legalComments: 'eof', write: false,
});
const bundle = result.outputFiles[0];
if (!bundle) throw new Error('No CLI output');
await writeFile(new URL('scripts/cli.mjs.tmp', output), bundle.contents, { mode: 0o755 });
await chmod(new URL('scripts/cli.mjs.tmp', output), 0o755);
await rename(new URL('scripts/cli.mjs.tmp', output), new URL('scripts/cli.mjs', output));
await writeFile(new URL('ui.json.tmp', output), `${JSON.stringify(ui, null, 2)}\n`);
await rename(new URL('ui.json.tmp', output), new URL('ui.json', output));
await copyFile(new URL('../../LICENSE', root), new URL('workflow/LICENSE', root));
await writeFile(new URL('workflow/THIRD_PARTY_LICENSES.txt', root), `commander\n${await readFile(new URL('node_modules/commander/LICENSE', root), 'utf8')}`);
console.log('Built workflow/chatwindow.alfredui/');
