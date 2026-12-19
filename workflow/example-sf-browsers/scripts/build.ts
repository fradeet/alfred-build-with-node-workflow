import { copyFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { ui } from '../src/ui.ts';

const output = new URL('../workflow/symbolsbrowser.alfredui/', import.meta.url);
await mkdir(new URL('resources/', output), { recursive: true });

// Publish the data first, then the entry point; Alfred never reads partial JSON.
await copyFile(
  new URL('../resources/symbols.json', import.meta.url),
  new URL('resources/symbols.json.tmp', output),
);
await rename(
  new URL('resources/symbols.json.tmp', output),
  new URL('resources/symbols.json', output),
);
await writeFile(new URL('ui.json.tmp', output), `${JSON.stringify(ui, null, 2)}\n`);
await rename(new URL('ui.json.tmp', output), new URL('ui.json', output));

console.log('Built workflow/symbolsbrowser.alfredui/');
