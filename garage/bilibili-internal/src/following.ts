import metadata from '../package.json' with { type: 'json' };
import { followingSuccessResponseSchema, responseEnvelopeSchema, type FollowingPage, type LiveRoom } from './schemas.ts';

export type { LiveRoom } from './schemas.ts';

function parsePage(value: unknown): FollowingPage {
  const response = responseEnvelopeSchema.safeParse(value);
  if (!response.success) throw new Error('Invalid Bilibili response.');
  if (response.data.code !== 0) {
    // Do not echo arbitrary response bodies or credentials in diagnostics.
    throw new Error(`Bilibili API error (${response.data.code}). Update your Bilibili cookies and try again.`);
  }
  const page = followingSuccessResponseSchema.safeParse(value);
  if (!page.success) {
    const invalidRoom = page.error.issues.some(issue => issue.path[0] === 'data' && issue.path[1] === 'list' && issue.path.length > 2);
    if (page.error.issues.some(issue => issue.path[0] !== 'data')) throw new Error('Invalid Bilibili response.');
    throw new Error(invalidRoom ? 'Invalid Bilibili room response.' : 'Invalid Bilibili pagination response.');
  }
  return page.data.data;
}

export async function listLiveFollowing(cookie: string, request: typeof fetch = fetch): Promise<LiveRoom[]> {
  cookie = cookie.trim();
  if (!cookie) throw new Error('Bilibili cookies are missing. Run Update Auth Cookies first.');
  if (/[\r\n]/.test(cookie)) throw new Error('Invalid Bilibili cookies.');
  const rooms = new Map<number, LiveRoom>();
  let totalPage = 1;
  for (let page = 1; page <= totalPage; page++) {
    const url = new URL('https://api.live.bilibili.com/xlive/web-ucenter/user/following');
    url.search = new URLSearchParams({ page: String(page), page_size: '9', ignoreRecord: '1', hit_ab: 'true' }).toString();
    const response = await request(url, {
      headers: {
        Cookie: cookie,
        'User-Agent': `${metadata.name}/${metadata.version} (Alfred Workflow; fradeet)`,
        Accept: 'application/json',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Bilibili HTTP error (${response.status}).`);
    const result = parsePage(await response.json());
    // Freeze the first page's bound; never stop merely because an offline room appears.
    if (page === 1) totalPage = result.totalPage;
    for (const room of result.list) rooms.set(room.roomid, room);
  }
  return [...rooms.values()].filter(room => room.live_status === 1);
}
