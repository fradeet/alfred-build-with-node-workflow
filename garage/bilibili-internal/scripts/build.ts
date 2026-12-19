import { build } from 'esbuild';
import { chmod, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = new URL('../workflow/cli', import.meta.url);
const temporary = new URL('../workflow/cli.tmp', import.meta.url);
const result = await build({
  absWorkingDir: root, entryPoints: ['src/cli.ts'], outfile: 'workflow/cli',
  bundle: true, platform: 'node', target: 'node24', format: 'esm', legalComments: 'eof', write: false,
});
await writeFile(temporary, result.outputFiles[0]!.contents, { mode: 0o755 });
await chmod(temporary, 0o755);
await rename(temporary, target);
const notices = await Promise.all(['commander', 'zod'].map(async name => {
  const license = await readFile(new URL(`../node_modules/${name}/LICENSE`, import.meta.url), 'utf8');
  return `${name}\n${license}`;
}));
await writeFile(new URL('../workflow/THIRD_PARTY_LICENSES.txt', import.meta.url), notices.join('\n\n'));
