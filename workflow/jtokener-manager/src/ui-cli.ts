#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { runUICommand } from './ui-runner.ts';

console.log(JSON.stringify(await runUICommand(
  fileURLToPath(new URL('./cli.mjs', import.meta.url)), process.argv.slice(2),
)));
