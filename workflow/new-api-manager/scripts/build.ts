import { build } from 'esbuild';
import { chmod, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/cli.ts'],
  outfile: 'workflow/cli.mjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  legalComments: 'eof',
  write: false,
});
const output = result.outputFiles[0];
if (!output) throw new Error('CLI build produced no output');
const target = join(root, 'workflow/cli.mjs');
const temporary = `${target}.${process.pid}.tmp`;
await writeFile(temporary, output.contents, { mode: 0o755 });
await chmod(temporary, 0o755);
await rename(temporary, target);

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
await writeFile(join(root, 'workflow/THIRD_PARTY_LICENSES.txt'), notices.join('\n\n'));
