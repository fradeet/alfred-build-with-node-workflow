import type { Command } from 'commander';
import { reviewQuerySchema } from '../api/schemas.ts';
import { loadConfig } from '../config.ts';
import { listFavourites } from '../services/favourite.ts';
import { favouriteFeedback } from '../alfred/favourite.ts';

export function registerFavourite(cli: Command): void {
  cli.command('favourite <action>')
    .description('Favourite commands: list')
    .option('--status <status>', 'marked | listening | listened | replay | postponed')
    .option('--order <field>', 'release | id | dl_count | price | review_count | rate_average_2dp | nsfw | updated_at', 'updated_at')
    .option('--sort <direction>', 'asc | desc', 'desc')
    .addHelpText('after', '\nExample: kikoeru favourite list --status marked --order updated_at --sort desc')
    .action(async (action: string, options: { status?: unknown; order?: unknown; sort?: unknown }, command: Command) => {
      if (action !== 'list') throw new Error(`Unknown favourite command: ${action}`);
      const query = reviewQuerySchema.safeParse(options);
      if (!query.success) {
        throw new Error(query.error.issues.map((issue) => `--${issue.path.join('.')}: ${issue.message}`).join('; '));
      }
      const config = loadConfig();
      const { works, covers } = await listFavourites(config, query.data, command.optsWithGlobals().debug || process.env.alfred_debug === '1');
      console.log(JSON.stringify(favouriteFeedback(works, covers, config.frontendUrl)));
    });
}
