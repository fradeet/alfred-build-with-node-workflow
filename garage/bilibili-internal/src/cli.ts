#!/usr/bin/env node
import { Command, CommanderError, Option } from 'commander';
import type { ScriptFilter } from 'alfred-types';
import { listLiveFollowing } from './following.ts';
import metadata from '../package.json' with { type: 'json' };

const cli = new Command().name(metadata.name).version(metadata.version)
  .exitOverride().configureOutput({ writeErr: () => {} });
cli.command('following').description('Followed Bilibili streamers')
  .command('live').description('List followed streamers currently live')
  .addOption(new Option('--output-format <format>').choices(['json', 'alfred']).default('json'))
  .action(async (options: { outputFormat: string }) => {
    const rooms = await listLiveFollowing(process.env.BI_BILIBILI_COOKIES ?? '');
    if (options.outputFormat === 'json') {
      console.log(JSON.stringify(rooms));
      return;
    }
    const output: ScriptFilter = {
      skipknowledge: true,
      items: rooms.length ? rooms.map(room => ({
        uid: String(room.roomid), title: room.uname,
        subtitle: [room.area_name_v2, room.title].filter(Boolean).join(' · '),
        arg: `https://live.bilibili.com/${room.roomid}`,
        match: [room.uname, room.title, room.area_name_v2].filter(Boolean).join(' '),
      })) : [{ title: 'No followed streamers are live', valid: false }],
    };
    console.log(JSON.stringify(output));
  });

try {
  await cli.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CommanderError && error.exitCode === 0) process.exit(0);
  const message = error instanceof CommanderError ? error.message
    : error instanceof Error && /^(Bilibili |Invalid Bilibili )/.test(error.message)
      ? error.message : 'Unable to fetch Bilibili live following. Check your connection and cookies.';
  if (process.argv.includes('alfred') || process.argv.includes('--output-format=alfred')) {
    const output: ScriptFilter = { items: [{ title: 'Unable to load live following', subtitle: message, valid: false }] };
    console.log(JSON.stringify(output));
  }
  console.error(message);
  process.exitCode = 1;
}
