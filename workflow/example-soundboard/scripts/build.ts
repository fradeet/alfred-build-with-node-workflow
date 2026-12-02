import { mkdir, rename, writeFile } from 'node:fs/promises';
import { ui } from '../src/ui.ts';

const output = new URL('../workflow/soundboard.alfredui/', import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL('ui.json.tmp', output), `${JSON.stringify(ui, null, 2)}\n`);
await rename(new URL('ui.json.tmp', output), new URL('ui.json', output));

console.log('Built workflow/soundboard.alfredui/');
