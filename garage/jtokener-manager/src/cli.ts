#!/usr/bin/env node
import { Command, CommanderError, Option } from 'commander';
import { channels, queryBilling, type BillingReport, type Channel } from './billing.ts';
import { loadDatabaseUrl, loadEnvironment } from './config.ts';
import { dateRange, InputError, presetRange, presets, type Preset } from './dates.ts';
import { csvPrepared, importCompleted, importFailed, mappingCompleted, mappingFailed, reportFailed, reportSucceeded } from './feedback.ts';
import { readBillingCsv } from './csv.ts';
import { importBillingCsv } from './import.ts';
import { loadMappings, mappingPath, parseChannelKey, saveMapping, upstreams, type Upstream } from './mappings.ts';

const cli = new Command().name('jtokener-manager')
  .description('JT revenue, upstream costs, gross profit and CSV import.')
  .option('--env-file <path>', 'Read database settings from an explicit environment file')
  .option('--mapping-file <path>', 'Absolute path to channel mappings (overrides Workflow Configuration)')
  .exitOverride().configureOutput({ outputError: () => {} });

interface SummaryOptions {
  start?: string;
  end?: string;
  preset?: Preset;
  outputFormat: 'json' | 'ui';
  envFile?: string;
  mappingFile?: string;
}

function mappingFile(url: string, options: SummaryOptions): string | undefined {
  return mappingPath(url, loadEnvironment(options.envFile), options.mappingFile);
}

async function reportFor(url: string, options: SummaryOptions, range = dateRange(options.start!, options.end!)): Promise<BillingReport> {
  return queryBilling(url, range, await loadMappings(mappingFile(url, options)));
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
    const report = await reportFor(loadDatabaseUrl(options.envFile), options, range);
    console.log(JSON.stringify(options.outputFormat === 'ui' ? reportSucceeded(report) : report));
  });

billing.command('inspect-csv').description('Validate a CSV and discover its TYY billing periods')
  .addOption(new Option('--channel <channel>', 'CSV source channel').choices(channels).makeOptionMandatory())
  .requiredOption('--file <path>', 'CSV file to inspect')
  .addOption(new Option('--output-format <format>', 'Response format').choices(['json', 'ui']).default('json'))
  .action(async (_options: unknown, command: Command) => {
    const options = command.optsWithGlobals<{ channel: Channel; file: string; outputFormat: 'json' | 'ui' }>();
    const parsed = await readBillingCsv(options.channel, options.file);
    const periods = parsed.channel === 'tyy' ? [...new Set(parsed.rows.map(row => row.billing_period))].sort().reverse() : [];
    console.log(JSON.stringify(options.outputFormat === 'ui'
      ? csvPrepared(options.channel, options.file, parsed.rows.length, periods)
      : { channel: options.channel, records: parsed.rows.length, billingPeriods: periods }));
  });

billing.command('import').description('Import CSV; TYY replaces one billing period, other sources skip duplicates')
  .addOption(new Option('--channel <channel>', 'CSV source channel').choices(channels).makeOptionMandatory())
  .requiredOption('--file <path>', 'CSV file to import')
  .option('--billing-period <YYYYMM>', 'TYY billing period to replace (required for TYY)')
  .option('--start <date>', 'Refresh spending from this date after import (UI only)')
  .option('--end <date>', 'Last included refresh date (UI only)')
  .addOption(new Option('--output-format <format>', 'Response format').choices(['json', 'ui']).default('json'))
  .action(async (_options: unknown, command: Command) => {
    const options = command.optsWithGlobals<SummaryOptions & { channel: Channel; file: string; billingPeriod?: string }>();
    const url = loadDatabaseUrl(options.envFile);
    const result = await importBillingCsv(url, options.channel, options.file, options.billingPeriod);
    if (options.outputFormat === 'json') { console.log(JSON.stringify(result)); return; }
    let report: BillingReport | undefined;
    try {
      if (options.start && options.end) report = await reportFor(url, options);
    } catch {
      // The import is already committed. A failed refresh must never be
      // presented as an import failure or encourage a second write attempt.
    }
    console.log(JSON.stringify(importCompleted(result, report)));
  });

billing.command('mapping').description('Assign JT channel IDs to upstream cost sources')
  .command('set').description('Save or remove a channel-ID mapping, then refresh the UI')
  .requiredOption('--jt-channel <json>', 'JSON string containing #ID or the original channel text; null for a missing channel')
  .addOption(new Option('--upstream <source>', 'Upstream assignment').choices([...upstreams, 'unmapped']).makeOptionMandatory())
  .option('--start <date>', 'First refresh date (UI only)')
  .option('--end <date>', 'Last refresh date (UI only)')
  .addOption(new Option('--output-format <format>', 'Response format').choices(['json', 'ui']).default('json'))
  .action(async (_options: unknown, command: Command) => {
    const options = command.optsWithGlobals<SummaryOptions & { jtChannel: string; upstream: Upstream | 'unmapped' }>();
    const channel = parseChannelKey(options.jtChannel);
    const url = loadDatabaseUrl(options.envFile);
    await saveMapping(mappingFile(url, options), channel, options.upstream);
    if (options.outputFormat === 'json') {
      console.log(JSON.stringify({ channel, upstream: options.upstream === 'unmapped' ? null : options.upstream, saved: true }));
      return;
    }
    let report: BillingReport | undefined;
    try { if (options.start && options.end) report = await reportFor(url, options); }
    catch { /* Saving succeeded; a failed refresh must not claim the save failed. */ }
    console.log(JSON.stringify(mappingCompleted(channel, options.upstream, report)));
  });

try {
  if (process.argv.length === 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    // Database errors may contain credentials, hosts, query fragments or record
    // contents. Only expose our input errors or a fixed connection error.
    const args = process.argv.slice(2);
    const isImport = args.some((arg, i) => arg === 'billing' && ['import', 'inspect-csv'].includes(args[i + 1] ?? ''));
    const isMapping = args.some((arg, i) => arg === 'billing' && args[i + 1] === 'mapping');
    const message = error instanceof InputError || error instanceof CommanderError
      ? error.message : isMapping ? 'Unable to save channel mappings. Check the mapping file and folder permissions.' : isImport
        ? 'CSV import failed. Check database access, table and sequence permissions, then try again.'
        : 'Unable to query billing. Check database settings, access and table availability.';
    console.error(message);
    // Recognize the requested UI format even when argument parsing failed.
    const isUI = args.includes('--output-format=ui') || args.some((arg, i) => arg === '--output-format' && args[i + 1] === 'ui');
    if (isUI) console.log(JSON.stringify(isMapping ? mappingFailed(message) : isImport ? importFailed(message) : reportFailed(message)));
    process.exitCode = 1;
  }
}
