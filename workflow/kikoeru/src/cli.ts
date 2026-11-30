#!/usr/bin/env node
import { Command, CommanderError } from 'commander';
import { registerFavourite } from './commands/favourite.ts';
import { registerWork } from './commands/work.ts';
import { errorFeedback, errorMessage } from './alfred/feedback.ts';

const cli = new Command()
  .name('kikoeru')
  .option('--debug', 'Write request diagnostics to stderr')
  .exitOverride()
  .configureOutput({ outputError: () => {} });
registerFavourite(cli);
registerWork(cli);

try {
  if (process.argv.length <= 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CommanderError && error.exitCode === 0) {
    // Help has already been written; this is a successful early exit.
  } else {
    const message = errorMessage(error);
    console.error(`[Kikoeru] ${message}`);
    if (process.argv.includes('favourite')) console.log(JSON.stringify(errorFeedback(message)));
    process.exitCode = 1;
  }
}
