import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { buildCli, root } from './build.ts';

const run = promisify(execFile);
await buildCli();
const staging = join(root, 'dist/package');
await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true });
// Explicit allowlist excludes Alfred prefs, credentials and local sync files.
for (const name of ['info.plist', 'README.md', 'run.sh']) {
  await cp(join(root, 'workflow', name), join(staging, name));
}
await cp(join(root, 'dist/cli.mjs'), join(staging, 'cli.mjs'));
await cp(join(root, 'LICENSE'), join(staging, 'LICENSE'));
const notices: string[] = [];
for (const name of ['cac', 'ky', 'zod']) {
  notices.push(`${name}\n${await readFile(join(root, 'node_modules', name, 'license'.toUpperCase()), 'utf8').catch(async () =>
    readFile(join(root, 'node_modules', name, 'license'), 'utf8'))}`);
}
await writeFile(join(staging, 'THIRD_PARTY_LICENSES.txt'), notices.join('\n\n'));
await run('/usr/bin/plutil', ['-replace', 'readme', '-string', await readFile(join(staging, 'README.md'), 'utf8'), join(staging, 'info.plist')]);
await run('/usr/bin/plutil', ['-lint', join(staging, 'info.plist')]);
const archive = join(root, 'dist/Kikoeru.alfredworkflow');
await rm(archive, { force: true });
await run('/usr/bin/ditto', ['-c', '-k', staging, archive]);
console.log(archive);
