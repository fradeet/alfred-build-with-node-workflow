import { build } from 'esbuild';
import { chmod, copyFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ui } from '../src/ui.ts';

const root = new URL('../', import.meta.url);
const output = new URL('workflow/try.alfredui/', root);
await mkdir(new URL('scripts/', output), { recursive: true });
for (const name of ['init-editor', 'render', 'settings-buttons']) {
  const result = await build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: [`src/scripts/${name}.ts`],
    bundle: true, platform: 'neutral', target: 'es2017', format: 'iife',
    globalName: 'TryAlfredUI', write: false,
    banner: { js: '#!/usr/bin/osascript -l JavaScript' },
    // JXA calls a global run(), outside the bundle's module scope.
    footer: { js: 'function run(argv) { return TryAlfredUI.run(argv); }' },
  });
  const bundle = result.outputFiles[0];
  if (!bundle) throw new Error(`No output for ${name}`);
  const temp = new URL(`scripts/${name}.tmp`, output);
  await writeFile(temp, bundle.contents);
  await chmod(temp, 0o755);
  await rename(temp, new URL(`scripts/${name}`, output));
}
await writeFile(new URL('ui.json.tmp', output), `${JSON.stringify(ui, null, 2)}\n`);
await rename(new URL('ui.json.tmp', output), new URL('ui.json', output));
await copyFile(new URL('../../LICENSE', root), new URL('workflow/LICENSE', root));
console.log('Built workflow/try.alfredui/');
