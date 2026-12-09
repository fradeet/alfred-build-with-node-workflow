#!/usr/bin/env node
import { Command, CommanderError, Option } from 'commander';
import { queryBilling } from './billing.ts';
import { loadDatabaseUrl } from './config.ts';
import { dateRange, InputError, presetRange, presets, type Preset } from './dates.ts';
import { reportFailed, reportSucceeded } from './feedback.ts';

const cli = new Command().name('jtokener-manager')
  .description('Read-only JT, MYU and ME spending reports.')
  .option('--env-file <path>', 'Read database settings from an explicit environment file')
  .exitOverride().configureOutput({ outputError: () => {} });

interface SummaryOptions {
  start?: string;
  end?: string;
  preset?: Preset;
  outputFormat: 'json' | 'ui';
  envFile?: string;
}

cli.command('billing').description('Billing reports')
  .command('summary').description('Summarize spending for an inclusive date range')
  .option('--start <date>', 'First date, YYYY-MM-DD')
  .option('--end <date>', 'Last included date, YYYY-MM-DD')
  .addOption(new Option('--preset <range>', 'Date shortcut in Asia/Shanghai').choices(presets).conflicts(['start', 'end']))
  .addOption(new Option('--output-format <format>', 'Response format').choices(['json', 'ui']).default('json'))
  .action(async (_options: SummaryOptions, command: Command) => {
    const options = command.optsWithGlobals<SummaryOptions>();
    if (!options.preset && (!options.start || !options.end)) {
      throw new InputError('Provide both --start and --end, or select --preset.');
    }
    const range = options.preset ? presetRange(options.preset) : dateRange(options.start!, options.end!);
    const report = await queryBilling(loadDatabaseUrl(options.envFile), range);
    console.log(JSON.stringify(options.outputFormat === 'ui' ? reportSucceeded(report) : report));
  });

try {
  if (process.argv.length === 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    // Database errors may contain credentials, hosts, query fragments or record
    // contents. Only expose our input errors or a fixed connection error.
    const message = error instanceof InputError || error instanceof CommanderError
      ? error.message : 'Unable to query billing. Check database settings, access and table availability.';
    console.error(message);
    // Recognize the requested UI format even when argument parsing failed.
    const args = process.argv.slice(2);
    const isUI = args.includes('--output-format=ui') || args.some((arg, i) => arg === '--output-format' && args[i + 1] === 'ui');
    if (isUI) console.log(JSON.stringify(reportFailed(message)));
    process.exitCode = 1;
  }
}
