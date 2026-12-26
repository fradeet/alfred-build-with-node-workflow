import { Command } from 'commander';
import { z } from 'zod';
import pkg from './package.json' with { type: 'json' };

function reportError(message: string): void {
  console.error(JSON.stringify({ success: false, message: message.trim() }));
}

const program: Command = new Command()
  .name('rotate.mjs')
  .configureOutput({ writeErr: reportError })
  .description('Replace the entire Feishu text block with JSON containing a fresh Dot access token.')
  .requiredOption('--document-id <id>', 'Feishu document ID')
  .requiredOption('--block-id <id>', 'Feishu text block ID')
  .addHelpText('after', '\nRequired environment: DOT_CLIENT_ID, DOT_CLIENT_SECRET, FEISHU_APP_ID, FEISHU_APP_SECRET')
  .parse();

const id = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const target = z.object({ documentId: id, blockId: id });
const credential = z.string().regex(/\S/);
const environment = z.object({
  DOT_CLIENT_ID: credential,
  DOT_CLIENT_SECRET: credential,
  FEISHU_APP_ID: credential,
  FEISHU_APP_SECRET: credential,
});
const token = z.object({
  access_token: z.string().regex(/^\S+$/),
  token_type: z.string().regex(/^Bearer$/i),
  code: z.literal(0).optional(),
  error: z.never().optional(),
});
const confirmation = z.object({ code: z.literal(0), error: z.never().optional() });

type RequestOptions = {
  method?: 'POST' | 'PATCH';
  authorization?: string;
  body: URLSearchParams | Record<string, unknown>;
};

async function request<T>(
  step: string,
  schema: z.ZodType<T>,
  url: string,
  { method = 'POST', authorization, body }: RequestOptions,
): Promise<T> {
  const headers: Record<string, string> = {
    'User-Agent': `${pkg.name}/${pkg.version} (Alfred Workflow; fradeet)`,
  };
  if (authorization) headers.Authorization = authorization;
  const form = body instanceof URLSearchParams;
  if (!form) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: form ? body : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const reason = error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network error';
    throw new Error(`${step}: ${reason}`);
  }

  const result: unknown = await response.json().catch(() => null);
  const parsed = schema.safeParse(result);
  if (!response.ok || !parsed.success) {
    const failure = z.object({ code: z.int() }).safeParse(result);
    const code = failure.success ? `, code ${failure.data.code}` : '';
    throw new Error(`${step} failed (HTTP ${response.status}${code})`);
  }
  return parsed.data;
}

async function rotate(
  { documentId, blockId }: z.infer<typeof target>,
  env: z.infer<typeof environment>,
): Promise<void> {
  const feishu = await request('Feishu authentication', token, 'https://accounts.feishu.cn/oauth/v3/token', {
    body: {
      client_id: env.FEISHU_APP_ID,
      client_secret: env.FEISHU_APP_SECRET,
      grant_type: 'client_credentials',
    },
  });

  const credentials = Buffer.from(`${env.DOT_CLIENT_ID}:${env.DOT_CLIENT_SECRET}`).toString('base64');
  const dot = await request('Dot authentication', token, 'https://dot.mindreset.tech/api/authV2/oauth2/token', {
    authorization: `Basic ${credentials}`,
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });

  const content = JSON.stringify({
    dot: { access_token: dot.access_token, token_type: dot.token_type },
  });
  const url = `https://open.feishu.cn/open-apis/docx/v1/documents/${documentId}/blocks/${blockId}?document_revision_id=-1`;
  await request('Feishu block update', confirmation, url, {
    method: 'PATCH',
    authorization: `${feishu.token_type} ${feishu.access_token}`,
    body: {
      update_text_elements: {
        elements: [{ text_run: { content } }],
      },
    },
  });
}

const options = target.safeParse(program.opts());
const credentials = environment.safeParse(process.env);
if (!options.success) {
  program.error('Invalid document or block ID. Use letters, numbers, underscores or hyphens.');
}
if (!credentials.success) {
  const missing = credentials.error.issues.map(issue => issue.path[0]);
  program.error(`Missing environment variables: ${missing.join(', ')}`);
}

try {
  await rotate(options.data, credentials.data);
  console.log(JSON.stringify({ success: true, message: 'Dot access token updated in Feishu.' }));
} catch (error) {
  reportError(error instanceof Error ? error.message : 'Token rotation failed');
  process.exitCode = 1;
}
