import type { CAC } from 'cac';
import { dlsiteId } from '../services/work.ts';

export function registerWork(cli: CAC): void {
  cli.command('work <action> <input>', 'Work commands: dlsite-id')
    .example('kikoeru work dlsite-id https://example.com/work/1234567')
    .action((action: string, input: string) => {
      if (action !== 'dlsite-id') throw new Error(`Unknown work command: ${action}`);
      console.log(dlsiteId(input));
    });
}
