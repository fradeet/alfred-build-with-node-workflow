#!/usr/bin/env node
import { cac } from 'cac';
import { registerFavourite } from './commands/favourite.ts';
import { registerWork } from './commands/work.ts';
import { errorFeedback, errorMessage } from './alfred/feedback.ts';

const cli = cac('kikoeru');
cli.option('--debug', 'Write request diagnostics to stderr').help();
registerFavourite(cli);
registerWork(cli);

try {
  cli.parse(process.argv, { run: false });
  if (!cli.options.help) {
    if (!cli.matchedCommand) {
      if (process.argv.length <= 2) cli.outputHelp();
      else throw new Error('Unknown command. Use --help to see available commands.');
    } else {
      await cli.runMatchedCommand();
    }
  }
} catch (error) {
  const message = errorMessage(error);
  console.error(`[Kikoeru] ${message}`);
  if (process.argv.includes('favourite')) console.log(JSON.stringify(errorFeedback(message)));
  process.exitCode = 1;
}
