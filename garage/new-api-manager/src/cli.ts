#!/usr/bin/env node
import { Argument, Command, CommanderError, InvalidArgumentError, Option } from 'commander';
import { listTasks, type TaskQuery } from './api/tasks.ts';
import { taskFeedback, errorFeedback } from './alfred/tasks.ts';
import { loadConfig } from './config.ts';
import { errorMessage } from './errors.ts';
import { listArtifacts } from './api/artifacts.ts';
import { artifactFeedback } from './alfred/artifacts.ts';

function integer(minimum: number, maximum = Number.MAX_SAFE_INTEGER) {
  return (value: string): number => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < minimum || number > maximum) {
      throw new InvalidArgumentError(`Expected an integer between ${minimum} and ${maximum}.`);
    }
    return number;
  };
}

const cli = new Command()
  .name('new-api-manager')
  .description('New API administrator task logs')
  .option('--env-file <path>', 'Load a .env file; existing environment variables take precedence')
  .option('--debug', 'Write request diagnostics to stderr')
  .exitOverride()
  .configureOutput({ outputError: () => {} });

const task = cli.command('task').description('Query asynchronous task logs')
  .action(() => { task.error('Missing subcommand. Use task list or task --help.'); });

task.command('list')
  .description('List task logs by descending ID with pagination')
  .addOption(new Option('--output-format <format>', 'Output format').choices(['json', 'alfred']).default('json'))
  .addOption(new Option('--page <number>', 'Page number').argParser(integer(1)).default(1))
  .addOption(new Option('--page-size <number>', 'Items per page').argParser(integer(1, 100)).default(20))
  .option('--task-id <id>', 'Exact task ID; an empty string disables this filter')
  .option('--status <status>', 'Exact status, e.g. QUEUED, IN_PROGRESS, SUCCESS, FAILURE')
  .option('--platform <platform>', 'Exact platform, e.g. zy, suno')
  .option('--action <action>', 'Exact action type')
  .addOption(new Option('--channel-id <id>', 'Channel ID').argParser(integer(1)))
  .addOption(new Option('--start-timestamp <seconds>', 'Submission time lower bound, in Unix seconds').argParser(integer(0)))
  .addOption(new Option('--end-timestamp <seconds>', 'Submission time upper bound, in Unix seconds').argParser(integer(0)))
  .action(async ({ outputFormat, ...query }: TaskQuery & { outputFormat: 'json' | 'alfred' }, command: Command) => {
    const options = command.optsWithGlobals<{ envFile?: string; debug?: boolean }>();
    const config = loadConfig(options.envFile);
    const result = await listTasks(config, query, options.debug || process.env.alfred_debug === '1');
    console.log(JSON.stringify(outputFormat === 'alfred' ? taskFeedback(result.data) : result));
  });

task.command('artifacts')
  .description('List the artifacts of a selected task')
  .addArgument(new Argument('<task-id>', 'Public task ID').argParser((value: string) => {
    if (!value.trim()) throw new InvalidArgumentError('Task ID must not be empty.');
    return value.trim();
  }))
  .addOption(new Option('--output-format <format>', 'Output format').choices(['json', 'alfred']).default('json'))
  .action(async (taskId: string, { outputFormat }: { outputFormat: 'json' | 'alfred' }, command: Command) => {
    const options = command.optsWithGlobals<{ envFile?: string; debug?: boolean }>();
    const result = await listArtifacts(loadConfig(options.envFile), taskId, options.debug || process.env.alfred_debug === '1');
    console.log(JSON.stringify(outputFormat === 'alfred' ? artifactFeedback(result.data) : result));
  });

try {
  if (process.argv.length <= 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    const message = errorMessage(error);
    console.error(`[New API] ${message}`);
    const args = process.argv.slice(2);
    const end = args.indexOf('--');
    const flags = end === -1 ? args : args.slice(0, end);
    const alfred = flags.some((arg, index) => arg === '--output-format=alfred'
      || (arg === '--output-format' && flags[index + 1] === 'alfred'));
    if (alfred) console.log(JSON.stringify(errorFeedback(message, flags.includes('artifacts') ? 'task artifacts' : 'task logs')));
    process.exitCode = 1;
  }
}
