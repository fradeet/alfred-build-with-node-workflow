#!/usr/bin/env node
import { Command, CommanderError, InvalidArgumentError, Option } from 'commander';
import { listTasks, type TaskQuery } from './api/tasks.ts';
import { taskFeedback, errorFeedback } from './alfred/tasks.ts';
import { loadConfig } from './config.ts';
import { errorMessage } from './errors.ts';

function integer(minimum: number, maximum = Number.MAX_SAFE_INTEGER) {
  return (value: string): number => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < minimum || number > maximum) {
      throw new InvalidArgumentError(`需要 ${minimum}–${maximum} 范围内的整数。`);
    }
    return number;
  };
}

const cli = new Command()
  .name('new-api-manager')
  .description('New API 管理员任务日志')
  .option('--env-file <path>', '显式加载 .env 文件，现有环境变量优先')
  .option('--debug', '将请求状态写入 stderr')
  .exitOverride()
  .configureOutput({ outputError: () => {} });

const task = cli.command('task').description('查询异步任务日志')
  .action(() => { task.error('缺少子命令，请使用 task list 或 task --help。'); });

task.command('list')
  .description('按 ID 从新到旧分页获取任务日志')
  .addOption(new Option('--output-format <format>', '输出格式').choices(['json', 'alfred']).default('json'))
  .addOption(new Option('--page <number>', '页码').argParser(integer(1)).default(1))
  .addOption(new Option('--page-size <number>', '每页条数').argParser(integer(1, 100)).default(20))
  .option('--task-id <id>', '完整任务 ID，空字符串表示不筛选')
  .option('--status <status>', '状态精确匹配，如 QUEUED、IN_PROGRESS、SUCCESS、FAILURE')
  .option('--platform <platform>', '平台精确匹配，如 zy、suno')
  .option('--action <action>', '操作类型精确匹配')
  .addOption(new Option('--channel-id <id>', '渠道 ID').argParser(integer(1)))
  .addOption(new Option('--start-timestamp <seconds>', '提交时间下限，Unix 秒').argParser(integer(0)))
  .addOption(new Option('--end-timestamp <seconds>', '提交时间上限，Unix 秒').argParser(integer(0)))
  .action(async ({ outputFormat, ...query }: TaskQuery & { outputFormat: 'json' | 'alfred' }, command: Command) => {
    const options = command.optsWithGlobals<{ envFile?: string; debug?: boolean }>();
    const config = loadConfig(options.envFile);
    const result = await listTasks(config, query, options.debug || process.env.alfred_debug === '1');
    console.log(JSON.stringify(outputFormat === 'alfred' ? taskFeedback(result.data) : result));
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
    if (alfred) console.log(JSON.stringify(errorFeedback(message)));
    process.exitCode = 1;
  }
}
