import { Option, type Command } from 'commander';
import { reviewQuerySchema, type ReviewQuery } from '../api/schemas.ts';
import { loadConfig } from '../config.ts';
import { listFavourites } from '../services/favourite.ts';
import { favouriteFeedback } from '../alfred/favourite.ts';

type ListOptions = ReviewQuery & { outputFormat: 'alfred' };

export function registerFavourite(cli: Command): void {
  const favourite = cli.command('favourite')
    .description('Manage favourites')
    .action(() => { favourite.error('Missing subcommand. Use favourite --help.'); });

  favourite.command('list')
    .description('List favourites with an explicit listening status')
    .addOption(new Option('--status <status>', 'Listening status')
      .choices(reviewQuerySchema.shape.status.options)
      .makeOptionMandatory())
    .addOption(new Option('--order <field>', 'Field to order by')
      .choices(reviewQuerySchema.shape.order.unwrap().options)
      .default('updated_at'))
    .addOption(new Option('--sort <direction>', 'Sort direction')
      .choices(reviewQuerySchema.shape.sort.unwrap().options)
      .default('desc'))
    .addOption(new Option('--output-format <format>', 'Output format')
      .choices(['alfred'])
      .makeOptionMandatory())
    .addHelpText('after', '\nExample: kikoeru favourite list --status marked --order updated_at --sort desc --output-format alfred')
    .action(async ({ outputFormat, ...query }: ListOptions, command: Command) => {
      const config = loadConfig();
      const debug = command.optsWithGlobals<{ debug?: boolean }>().debug || process.env.alfred_debug === '1';
      const { works, covers } = await listFavourites(config, query, debug);
      switch (outputFormat) {
        case 'alfred':
          console.log(JSON.stringify(favouriteFeedback(works, covers, config.frontendUrl)));
          break;
      }
    });
}
