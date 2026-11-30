import type { Command } from 'commander';
import { dlsiteId } from '../services/work.ts';

export function registerWork(cli: Command): void {
  cli.command('work <action> <input>')
    .description('Work commands: dlsite-id')
    .addHelpText('after', '\nExample: kikoeru work dlsite-id https://example.com/work/1234567')
    .action((action: string, input: string) => {
      if (action !== 'dlsite-id') throw new Error(`Unknown work command: ${action}`);
      console.log(dlsiteId(input));
    });
}
