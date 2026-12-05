#!/usr/bin/env node
import { Command, CommanderError } from 'commander';
import { HTTPError } from 'ky';
import type { JSONActions } from 'alfred-ui-types/schema';
import { createClient } from './api/client.ts';
import { searchSubjects } from './api/subjects.ts';
import { loadConfig } from './config.ts';
import { emptyKeyword, noResults, openDetail, searchFailed, searchSucceeded } from './responses.ts';

function output(value: JSONActions): void { console.log(JSON.stringify(value)); }

const cli = new Command().name('bangumi-search')
  .exitOverride().configureOutput({ outputError: () => {} });

cli.command('search').argument('<keyword>').action(async (keyword: string) => {
  const query = keyword.trim();
  if (!query) {
    output(emptyKeyword());
    return;
  }
  const subjects = await searchSubjects(createClient(loadConfig()), query);
  if (subjects.length === 0) output(noResults(query));
  else output(searchSucceeded(subjects));
});

cli.command('open').argument('<uid>').action((uid: string) => {
  // Deselecting a row passes an empty uid; anything but a positive integer is ignored.
  if (!/^[1-9]\d*$/.test(uid)) output({});
  else output(openDetail(uid));
});

try {
  if (process.argv.length === 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    // Avoid echoing raw network or parse failures into the UI notice.
    console.error(`[Bangumi Search] ${error instanceof Error ? error.message : 'Unknown error'}`);
    if (process.argv[2] === 'search') {
      const message = error instanceof CommanderError ? error.message
        : error instanceof HTTPError ? `Search failed (HTTP ${error.response.status}).`
        : searchFailedDefault();
      output(searchFailed(message));
    }
    process.exitCode = 1;
  }
}

function searchFailedDefault(): string {
  return 'Unable to search Bangumi. Check your network and try again.';
}
