import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';

export interface Message { role: string; content: string }

export function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export function environment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing configuration: ${name}`);
  return value;
}

export async function atomicWrite(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(value), { mode: 0o600, flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function readChat(path: string, allowMissing = false): Promise<Message[]> {
  let value: unknown;
  try { value = JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (allowMissing && missing(error)) return []; throw error; }
  if (!Array.isArray(value) || !value.every(item => item && typeof item.role === 'string' && typeof item.content === 'string')) {
    throw new Error('Invalid chat history');
  }
  return value;
}

export async function listChats(): Promise<Record<string, string>[]> {
  const directory = environment('alfred_workflow_data');
  let names: string[];
  try { names = await readdir(directory); }
  catch (error) { if (missing(error)) return []; throw error; }
  const rows: Record<string, string>[] = [];
  for (const name of names.filter(name => !name.startsWith('.') && name.endsWith('.json')).sort().reverse()) {
    const file = join(directory, name);
    try {
      const first = (await readChat(file)).find(message => message.role === 'user');
      if (first) rows.push({ uid: file, 'chatName.text': first.content });
    } catch { console.error('[Brain Outsourcing] Skipped an unreadable chat history'); }
  }
  return rows;
}

export function question(prompt: string): string {
  return `> [!alfredSelectedResultBackgroundColor:questionmark.circle:Question]\n${prompt.split('\n').map(line => `> ${line}  `).join('\n')}`;
}

export function markdown(messages: Message[]): string {
  return messages.map((message, index) => {
    if (message.role === 'assistant') return `\n\n${message.content}`;
    if (message.role !== 'user') return '';
    const interrupted = !messages[index + 1] || messages[index + 1]?.role === 'user';
    return `\n\n${question(message.content)}${interrupted ? '\n\n[Answer Interrupted]' : ''}`;
  }).join('');
}
