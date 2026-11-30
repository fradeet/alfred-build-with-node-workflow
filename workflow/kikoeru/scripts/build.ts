import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { chmod, cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeCache } from '../src/cache.ts';

export const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildCli(): Promise<void> {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/cli.ts'],
    outfile: 'workflow/cli.mjs',
    bundle: true,
    platform: 'node',
    target: 'node26',
    format: 'esm',
    legalComments: 'eof',
    write: false,
  });
  const output = result.outputFiles[0];
  if (!output) throw new Error('CLI build produced no output');
  // Publish atomically so Alfred never starts a partially written bundle.
  await writeCache(join(root, 'workflow/cli.mjs'), output.contents);
  await chmod(join(root, 'workflow/cli.mjs'), 0o755);
  await cp(join(root, 'LICENSE'), join(root, 'workflow/LICENSE'));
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
}

if (import.meta.main) await buildCli();
