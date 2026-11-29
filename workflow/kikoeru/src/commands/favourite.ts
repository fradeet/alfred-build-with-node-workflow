import type { CAC } from 'cac';
import { statusSchema } from '../api/schemas.ts';
import { loadConfig } from '../config.ts';
import { listFavourites } from '../services/favourite.ts';
import { favouriteFeedback } from '../alfred/favourite.ts';

export function registerFavourite(cli: CAC): void {
  cli.command('favourite <action>', 'Favourite commands: list')
    .option('--status <status>', 'marked | listening | listened | replay | postponed')
    .example('kikoeru favourite list --status marked')
    .action(async (action: string, options: { status?: unknown; debug?: boolean }) => {
      if (action !== 'list') throw new Error(`Unknown favourite command: ${action}`);
      const status = statusSchema.safeParse(options.status);
      if (!status.success) throw new Error('--status must be marked, listening, listened, replay or postponed');
      const config = loadConfig();
      const { works, covers } = await listFavourites(config, status.data, options.debug);
      console.log(JSON.stringify(favouriteFeedback(works, covers, config.frontendUrl)));
    });
}
