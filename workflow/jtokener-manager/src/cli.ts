#!/usr/bin/env node
import { Command, CommanderError, Option } from 'commander';
import { channels, queryBilling, type BillingReport, type Channel } from './billing.ts';
import { loadDatabaseUrl } from './config.ts';
import { dateRange, InputError, presetRange, presets, type Preset } from './dates.ts';
import { importCompleted, importFailed, reportFailed, reportSucceeded } from './feedback.ts';
import { importBillingCsv } from './import.ts';

const cli = new Command().name('jtokener-manager')
  .description('JT, MYU and ME spending reports and CSV import.')
  .option('--env-file <path>', 'Read database settings from an explicit environment file')
  .exitOverride().configureOutput({ outputError: () => {} });

interface SummaryOptions {
  start?: string;
  end?: string;
  preset?: Preset;
  outputFormat: 'json' | 'ui';
  envFile?: string;
}

const billing = cli.command('billing').description('Billing reports and CSV imports');
billing.command('summary').description('Summarize spending for an inclusive date range')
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

billing.command('import').description('Import a channel CSV atomically, skipping duplicate records')
  .addOption(new Option('--channel <channel>', 'CSV source channel').choices(channels).makeOptionMandatory())
  .requiredOption('--file <path>', 'CSV file to import')
  .option('--start <date>', 'Refresh spending from this date after import (UI only)')
  .option('--end <date>', 'Last included refresh date (UI only)')
  .addOption(new Option('--output-format <format>', 'Response format').choices(['json', 'ui']).default('json'))
  .action(async (_options: unknown, command: Command) => {
    const options = command.optsWithGlobals<SummaryOptions & { channel: Channel; file: string }>();
    const url = loadDatabaseUrl(options.envFile);
    const result = await importBillingCsv(url, options.channel, options.file);
    if (options.outputFormat === 'json') { console.log(JSON.stringify(result)); return; }
    let report: BillingReport | undefined;
    try {
      if (options.start && options.end) report = await queryBilling(url, dateRange(options.start, options.end));
    } catch {
      // The import is already committed. A failed refresh must never be
      // presented as an import failure or encourage a second write attempt.
    }
    console.log(JSON.stringify(importCompleted(result, report)));
  });

try {
  if (process.argv.length === 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    // Database errors may contain credentials, hosts, query fragments or record
    // contents. Only expose our input errors or a fixed connection error.
    const args = process.argv.slice(2);
    const isImport = args.some((arg, i) => arg === 'billing' && args[i + 1] === 'import');
    const message = error instanceof InputError || error instanceof CommanderError
      ? error.message : isImport
        ? 'CSV import failed. Check database access, INSERT and sequence permissions, then try again.'
        : 'Unable to query billing. Check database settings, access and table availability.';
    console.error(message);
    // Recognize the requested UI format even when argument parsing failed.
    const isUI = args.includes('--output-format=ui') || args.some((arg, i) => arg === '--output-format' && args[i + 1] === 'ui');
    if (isUI) console.log(JSON.stringify(isImport ? importFailed(message) : reportFailed(message)));
    process.exitCode = 1;
  }
}
