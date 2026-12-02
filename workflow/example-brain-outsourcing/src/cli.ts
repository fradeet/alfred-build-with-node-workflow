#!/usr/bin/env node
import { Command, CommanderError } from 'commander';
import type { JSONActions } from 'alfred-ui-types';
import { fileURLToPath } from 'node:url';
import { listChats, markdown, readChat } from './history.ts';
import { ready, submissionFailed } from './feedback.ts';
import { poll, runWorker, submit } from './stream.ts';

function output(value: JSONActions): void { console.log(JSON.stringify(value)); }

const cli = new Command().name('brain-outsourcing')
  .exitOverride().configureOutput({ outputError: () => {} });
const chat = cli.command('chat').description('Chat history and streaming UI actions');
chat.command('list').action(async () => output({ update: { ids: { chatList: { data: { src: await listChats() } } } } }));
chat.command('load').argument('<file>').action(async (file: string) => output({
  variables: { current_chat_file: file || null },
  update: { ids: {
    chatArea: { text: file ? markdown(await readChat(file)) : '', behaviour: { mode: 'replace', scroll: 'end' } },
    promptField: { focus: true },
  } },
}));
chat.command('copy').argument('<file>').action(async (file: string) => {
  const response = (await readChat(file)).findLast(message => message.role === 'assistant');
  // Always clear the variable so a missing response cannot copy a previous chat's answer.
  output({ variables: { last_response: response?.content ?? '' } });
});
chat.command('submit').argument('<file>').argument('<prompt>').action(async (file: string, prompt: string) => {
  const result = await submit(file, prompt, fileURLToPath(import.meta.url));
  output({ ...result, variables: { submission_followup: {}, ...result.variables } });
});
chat.command('poll').argument('<file>').argument('<stream-id>').action(async (file: string, id: string) => output(await poll(file, id)));
cli.command('stream-worker', { hidden: true }).argument('<stream-id>').action(runWorker);

try {
  if (process.argv.length === 2) cli.outputHelp();
  else await cli.parseAsync(process.argv);
} catch (error) {
  if (!(error instanceof CommanderError && error.exitCode === 0)) {
    // Avoid logging file contents, endpoints, credentials or arbitrary parse failures.
    const message = error instanceof CommanderError ? error.message : 'Unable to complete chat action. Check configuration and chat history.';
    console.error(`[Brain Outsourcing] ${message}`);
    if (process.argv[2] === 'chat') {
      if (process.argv[3] === 'submit') output(submissionFailed(message));
      else if (process.argv[3] === 'poll') output(ready(message, false));
      else output({ sound: { src: 'Basso' }, variables: { last_response: '' } });
    }
    process.exitCode = 1;
  }
}
