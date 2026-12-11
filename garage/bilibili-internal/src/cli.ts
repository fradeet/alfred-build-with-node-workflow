#!/usr/bin/env node
import { Argument, Command, CommanderError, InvalidArgumentError, Option } from 'commander';
import type { ScriptFilter } from 'alfred-types';
import { defaultPagination, listLiveFollowing } from './following.ts';
import metadata from '../package.json' with { type: 'json' };
import { cachedLiveFollowing } from './cache.ts';
import { avatarIdPattern, downloadAvatar } from './avatars.ts';
import { liveFollowingFeedback } from './alfred.ts';
import { batchIdPattern, dispatchAvatars, downloadAvatarBatch, planAvatarDisplay } from './avatar-dispatch.ts';
import { runtimeConfig } from './config.ts';

const cli = new Command().name(metadata.name).version(metadata.version)
  .exitOverride().configureOutput({ writeErr: () => {} });
function positiveInteger(value: string): number {
  const number = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 1) {
    throw new InvalidArgumentError('Expected a positive integer.');
  }
  return number;
}
cli.command('following').description('Followed Bilibili streamers')
  .command('live').description('List live followed streamers from one page')
  .addOption(new Option('--page <number>', 'Page number, starting at 1').argParser(positiveInteger).default(defaultPagination.page))
  .addOption(new Option('--page-size <number>', 'Number of entries to request per page').argParser(positiveInteger).default(defaultPagination.pageSize))
  .addOption(new Option('--output-format <format>').choices(['json', 'alfred']).default('json'))
  .option('--cache-dir <directory>', 'Cache directory (defaults to Alfred cache or the system temporary directory)')
  .action(async (options: { outputFormat: string; cacheDir?: string; page: number; pageSize: number }) => {
    const config = runtimeConfig(options);
    const pagination = { page: options.page, pageSize: options.pageSize };
    if (options.outputFormat === 'json') {
      const rooms = await listLiveFollowing(config.cookie, pagination);
      console.log(JSON.stringify(rooms));
      return;
    }
    const snapshot = await cachedLiveFollowing(config.cookie, config.cacheDir, pagination, config.listCacheKey);
    const rooms = snapshot.rooms;
    const sameSnapshot = snapshot.cacheKey === config.listCacheKey;
    const pollStartedAt = sameSnapshot ? config.pollStartedAt : undefined;
    const plan = await planAvatarDisplay(rooms, config.cacheDir, config.cliPath, undefined, snapshot.cacheKey ? {
      cacheKey: snapshot.cacheKey,
      serializedState: sameSnapshot ? config.avatarState : undefined,
      continuing: sameSnapshot && (config.avatarState !== undefined || Number(config.pollStartedAt) > 0),
    } : undefined);
    const output = liveFollowingFeedback(rooms, plan.avatars, pollStartedAt, snapshot.cacheKey, plan.avatarState);
    await new Promise<void>((resolve, reject) => {
      process.stdout.write(`${JSON.stringify(output)}\n`, error => error ? reject(error) : resolve());
    });
    await plan.afterOutput?.();
  });

const avatar = cli.command('avatar').description('Avatar cache tasks');
avatar.command('download').description('Download one queued public avatar')
  .addArgument(new Argument('<id>', 'Avatar job ID').argParser(value => {
    if (!avatarIdPattern.test(value)) throw new InvalidArgumentError('Invalid avatar job ID.');
    return value;
  }))
  .requiredOption('--cache-dir <directory>', 'Cache directory containing the queued job')
  .action(async (id: string, options: { cacheDir: string }) => {
    const config = runtimeConfig(options);
    if (!await downloadAvatar(id, config.cacheDir)) {
      console.error('Avatar download failed.');
      process.exitCode = 1;
    }
  });

avatar.command('dispatch').description('Submit a prepared avatar batch in the background')
  .addArgument(new Argument('<id>', 'Avatar batch ID').argParser(value => {
    if (!batchIdPattern.test(value)) throw new InvalidArgumentError('Invalid avatar batch ID.');
    return value;
  }))
  .requiredOption('--cache-dir <directory>', 'Cache directory containing the prepared batch')
  .action(async (id: string, options: { cacheDir: string }) => {
    const config = runtimeConfig(options);
    await dispatchAvatars(id, config.cacheDir, config.cliPath);
  });

avatar.command('download-batch').description('Download a queued avatar batch with three concurrent requests')
  .addArgument(new Argument('<id>', 'Avatar batch ID').argParser(value => {
    if (!batchIdPattern.test(value)) throw new InvalidArgumentError('Invalid avatar batch ID.');
    return value;
  }))
  .requiredOption('--cache-dir <directory>', 'Cache directory containing the queued batch')
  .action(async (id: string, options: { cacheDir: string }) => {
    const config = runtimeConfig(options);
    const result = await downloadAvatarBatch(id, config.cacheDir);
    console.log(`Downloaded ${result.downloaded}/${result.total} avatars.`);
    if (result.downloaded < result.total) process.exitCode = 1;
  });

try {
  await cli.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CommanderError && error.exitCode === 0) process.exit(0);
  const message = error instanceof CommanderError ? error.message
    : error instanceof Error && /^(Bilibili |Invalid Bilibili )/.test(error.message)
      ? error.message : 'Unable to fetch Bilibili live following. Check your connection and cookies.';
  if (process.argv.includes('alfred') || process.argv.includes('--output-format=alfred')) {
    const output: ScriptFilter = {
      cache: { seconds: 0 },
      variables: { BI_LIST_CACHE_KEY: '', BI_AVATAR_STATE: '', BI_AVATAR_POLL_STARTED_AT: '' },
      items: [{ title: 'Unable to load live following', subtitle: message, valid: false }],
    };
    console.log(JSON.stringify(output));
  }
  console.error(message);
  process.exitCode = 1;
}
