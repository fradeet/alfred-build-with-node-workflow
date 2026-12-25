#!/usr/bin/env node
/**
 * flomo MCP OAuth 登录脚本（独立、零依赖，Node >= 18）
 *
 * 目标：走完「未授权探针 → 资源/授权服务器发现 → 动态注册 → 授权码 + PKCE →
 * 换票 → 验票」，把 refresh_token + client_id 原子写入本地 0600 文件。
 *
 * 依据：docs/flomo MCP OAuth 认证文档：从发现到注销.md
 *
 * 用法：
 *   node oauth-login.mjs
 *   node oauth-login.mjs --port 41000 --out ~/.config/flomo/credentials.json
 *   node oauth-login.mjs --no-browser            # 只打印授权地址，自己粘到浏览器
 *   node oauth-login.mjs --no-verify             # 跳过 /mcp initialize 验票
 *
 * 前提：flomo PRO 及以上会员；浏览器里已登录 flomo（或现场登录）。
 *
 * 关于 refresh_token：文档实测它不轮换，等同长期静态密钥。
 * 只放在本机（0600 文件 / 系统钥匙串 / mcporter vault），不要写进飞书文档等中转。
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const PKG = 'flomo-oauth';

const USAGE = `flomo MCP OAuth 登录脚本

用法：node oauth-login.mjs [选项]

选项：
  --base <url>          授权服务器地址，默认 https://flomoapp.com
  --port <n>            本地回调端口，默认 39201（redirect_uri = http://127.0.0.1:<port>/callback）
  --out <file>          凭据输出路径，默认 ./flomo-credentials.json
  --client-name <name>  注册时的 client_name，默认 flomo-oauth-<主机名>
  --timeout <sec>       等待浏览器回调的秒数，默认 300
  --no-browser          不自动打开浏览器，只打印授权地址
  --no-verify           换票后不再调 /mcp initialize 验票
  -h, --help            显示本帮助

说明：
  · 每次运行都会重新动态注册一个 client（DCR 无需认证），client_id 与端口绑定；
  · 授权码一次性使用，脚本收到回调后立即换票，无需手工复制；
  · 输出文件权限 0600，先写临时文件再 rename，避免读到半成品。`;

const log = (...a) => console.error(`[${PKG}]`, ...a);
const info = (msg) => console.error(`         ${msg}`);
let stepNo = 0;
const step = (msg) => console.error(`\n[${++stepNo}] ${msg}`);

function fail(msg) {
  console.error(`\n[${PKG}] ✖ ${msg}`);
  process.exit(1);
}

// ---------------------------------------------------------------- 参数

function parseArgs(argv) {
  const opts = {
    base: 'https://flomoapp.com',
    port: 39201,
    out: path.resolve('flomo-credentials.json'),
    clientName: `${PKG}-${os.hostname().split('.')[0] || 'local'}`,
    timeoutSec: 300,
    openBrowser: true,
    verify: true,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) fail(`${arg} 缺少取值\n\n${USAGE}`);
      return v;
    };
    switch (arg) {
      case '-h':
      case '--help':
        console.log(USAGE);
        process.exit(0);
      case '--base':
        opts.base = next().replace(/\/+$/, '');
        break;
      case '--port':
        opts.port = Number(next());
        break;
      case '--out':
        opts.out = path.resolve(next());
        break;
      case '--client-name':
        opts.clientName = next();
        break;
      case '--timeout':
        opts.timeoutSec = Number(next());
        break;
      case '--no-browser':
        opts.openBrowser = false;
        break;
      case '--no-verify':
        opts.verify = false;
        break;
      default:
        fail(`未知参数：${arg}\n\n${USAGE}`);
    }
  }

  if (!Number.isInteger(opts.port) || opts.port < 1 || opts.port > 65535) fail('--port 需要是 1-65535 的整数');
  if (!Number.isFinite(opts.timeoutSec) || opts.timeoutSec <= 0) fail('--timeout 需要是正数');
  return opts;
}

// ---------------------------------------------------------------- HTTP 小工具

async function readBody(res) {
  const text = await res.text();
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('json')) {
    try {
      return JSON.parse(text);
    } catch {
      /* 回落成文本 */
    }
  }
  return text;
}

class OAuthError extends Error {
  constructor(status, body, where) {
    const isObj = body && typeof body === 'object';
    const code = isObj ? body.error : '';
    const desc = isObj ? body.error_description : typeof body === 'string' ? body.trim() : '';
    super(`${where} 失败：HTTP ${status}${code ? ` ${code}` : ''}${desc ? ` — ${desc}` : ''}`);
    this.status = status;
    this.code = code;
    this.description = desc;
  }
}

/** GET / POST JSON，非 2xx 抛 OAuthError */
async function request(url, { method = 'GET', headers = {}, body } = {}) {
  let res;
  try {
    res = await fetch(url, { method, headers, body, redirect: 'manual' });
  } catch (err) {
    throw new Error(`请求 ${url} 失败：${err.message}${err.cause?.code ? `（${err.cause.code}）` : ''}`);
  }
  const data = await readBody(res);
  if (!res.ok) throw new OAuthError(res.status, data, `${method} ${new URL(url).pathname}`);
  return { res, data };
}

function formPost(url, fields, extraHeaders = {}) {
  return request(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
      ...extraHeaders,
    },
    body: new URLSearchParams(fields).toString(),
  });
}

/** 从 text/event-stream 或 JSON 中取第一条 JSON-RPC 消息 */
function parseRpcPayload(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      /* 继续按 SSE 解析 */
    }
  }
  for (const line of trimmed.split(/\r?\n/)) {
    if (line.startsWith('data:')) {
      try {
        return JSON.parse(line.slice(5).trim());
      } catch {
        /* 跳过坏行 */
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------- ①-③ 发现

async function discover(base) {
  step('未授权探针 POST /mcp（期望 401 + WWW-Authenticate）');
  const probe = await fetch(new URL('/mcp', base), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: PKG, version: '1.0' } },
    }),
  });
  const challenge = probe.headers.get('www-authenticate') || '';
  if (probe.status !== 401) {
    info(`提示：探针返回 ${probe.status}（预期 401），继续按默认地址发现`);
  }
  const rmMatch = challenge.match(/resource_metadata="([^"]+)"/);
  const rmUrl = rmMatch ? rmMatch[1] : new URL('/.well-known/oauth-protected-resource', base).toString();
  info(`resource_metadata → ${rmUrl}`);

  step('资源元数据 GET /.well-known/oauth-protected-resource');
  const { data: rm } = await request(rmUrl, { headers: { accept: 'application/json' } });
  info(`resource = ${rm.resource}`);
  info(`authorization_servers = ${JSON.stringify(rm.authorization_servers)}`);
  info(`scopes_supported = ${JSON.stringify(rm.scopes_supported)}`);
  info(`bearer_methods_supported = ${JSON.stringify(rm.bearer_methods_supported)}`);

  const issuer = (rm.authorization_servers && rm.authorization_servers[0]) || base;

  step('授权服务器元数据 GET /.well-known/oauth-authorization-server');
  const u = new URL(issuer);
  const suffix = u.pathname.replace(/\/+$/, '');
  const candidates = [
    `${u.origin}/.well-known/oauth-authorization-server${suffix}`,
    `${issuer}/.well-known/oauth-authorization-server`,
  ];
  let as;
  let lastErr;
  for (const candidate of candidates) {
    try {
      ({ data: as } = await request(candidate, { headers: { accept: 'application/json' } }));
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!as) throw lastErr || new Error('无法获取授权服务器元数据');

  info(`issuer = ${as.issuer}`);
  info(`authorize = ${as.authorization_endpoint}`);
  info(`token = ${as.token_endpoint}`);
  info(`register = ${as.registration_endpoint}`);
  info(`PKCE = ${JSON.stringify(as.code_challenge_methods_supported)}，grant = ${JSON.stringify(as.grant_types_supported)}`);

  if (!as.authorization_endpoint || !as.token_endpoint || !as.registration_endpoint) {
    throw new Error('授权服务器元数据缺少必要端点');
  }
  if (as.code_challenge_methods_supported && !as.code_challenge_methods_supported.includes('S256')) {
    throw new Error('授权服务器不支持 PKCE S256，脚本无法继续');
  }
  return { issuer: as.issuer || issuer, resource: rm.resource, as };
}

// ---------------------------------------------------------------- 回调监听

function htmlPage(title, body) {
  return `<!doctype html><meta charset="utf-8"><title>${title}</title>
<body style="font:16px/1.7 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;padding:56px 24px;text-align:center;color:#222">
<h2 style="margin:0 0 12px">${title}</h2><p style="margin:0;color:#666">${body}</p></body>`;
}

function respond(res, status, html) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(html);
}

/**
 * 在本机 127.0.0.1:<port>/callback 等授权码。
 * 返回 { promise, close }；promise 兑现 { code }，失败 reject。
 */
function startCallbackServer({ port, expectedState, expectedIssuer, timeoutMs }) {
  let settled = false;
  let timer;
  let onDone;
  const promise = new Promise((resolve, reject) => {
    onDone = { resolve, reject };
  });
  // 监听可能在我们 await 之前就失败（如端口占用），先挂个空 catch 防止 unhandledRejection
  promise.catch(() => {});

  const finish = (fn, value) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    fn(value);
  };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname !== '/callback') {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }

    const p = url.searchParams;
    const err = p.get('error');
    const desc = p.get('error_description');
    const code = p.get('code');
    const state = p.get('state');
    const iss = p.get('iss');

    const abort = (msg) => {
      if (settled) {
        respond(res, 409, htmlPage('已处理过', '该回调已被使用，请回到终端查看结果。'));
        return;
      }
      respond(res, 400, htmlPage('授权失败', msg));
      server.close();
      finish(onDone.reject, new Error(msg));
    };

    if (err) return abort(`授权服务器返回错误：${err}${desc ? `（${desc}）` : ''}`);
    if (!code) return abort('回调缺少 code 参数');
    if (state !== expectedState) return abort(`state 不匹配（收到 ${state ?? '空'}），疑似 CSRF，已中止`);
    if (iss && iss !== expectedIssuer) return abort(`iss 不匹配（收到 ${iss}，期望 ${expectedIssuer}）`);

    respond(res, 200, htmlPage('✅ 授权完成', '可以关闭这个页面，回到终端查看结果。'));
    server.close();
    finish(onDone.resolve, { code });
  });

  let onReady;
  const ready = new Promise((resolve, reject) => {
    onReady = { resolve, reject };
  });

  server.on('error', (err) => {
    const e =
      err.code === 'EADDRINUSE'
        ? new Error(`端口 ${port} 已被占用，请用 --port 换一个端口后重试`)
        : err;
    onReady.reject(e);
    finish(onDone.reject, e);
  });

  server.listen(port, '127.0.0.1', () => {
    info(`回调监听已启动：http://127.0.0.1:${port}/callback`);
    onReady.resolve();
  });

  timer = setTimeout(() => {
    server.close();
    finish(onDone.reject, new Error(`等待浏览器回调超时（${Math.round(timeoutMs / 1000)} 秒）`));
  }, timeoutMs);
  timer.unref?.();

  ready.catch(() => {}); // 见上：避免 await 之前的未处理拒绝

  return {
    ready,
    promise,
    close: () => {
      clearTimeout(timer);
      try {
        server.close();
      } catch {
        /* 已关闭 */
      }
    },
  };
}

function openBrowser(url) {
  if (!url) return;
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => info('（自动打开浏览器失败，请手动复制上面的地址）'));
    child.unref();
  } catch {
    info('（自动打开浏览器失败，请手动复制上面的地址）');
  }
}

// ---------------------------------------------------------------- 主流程

async function main() {
  if (typeof fetch !== 'function') fail('当前 Node 不支持全局 fetch，请使用 Node 18 及以上版本');

  const opts = parseArgs(process.argv.slice(2));
  const redirectUri = `http://127.0.0.1:${opts.port}/callback`;

  console.error(`[${PKG}] base=${opts.base}`);
  console.error(`[${PKG}] redirect_uri=${redirectUri}`);
  console.error(`[${PKG}] out=${opts.out}`);

  const { issuer, resource, as } = await discover(opts.base);

  // ---- PKCE + state（文档 §5.1），先算好，回调监听要拿它做比对
  step('生成 PKCE（S256）与 state');
  const verifier = crypto.randomBytes(32).toString('hex');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  info(`verifier ${verifier.length} 字符，challenge ${challenge.length} 字符`);

  // 先占端口，避免注册完客户端才发现端口不可用
  const callback = startCallbackServer({
    port: opts.port,
    expectedState: state,
    expectedIssuer: issuer,
    timeoutMs: opts.timeoutSec * 1000,
  });

  try {
    // 先确认端口真的能监听，再注册客户端（否则会留下一个无法回调的孤儿 client）
    await callback.ready;

    step('动态注册客户端 POST /oauth/register');
    const { data } = await request(as.registration_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        client_name: opts.clientName,
        redirect_uris: [redirectUri],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    if (!data || !data.client_id) throw new Error('注册响应缺少 client_id');
    const registration = data;
    info(`client_id = ${registration.client_id}`);
    info(`auth_method = ${registration.token_endpoint_auth_method || 'none'}`);
    if (registration.client_secret) info('服务器下发了 client_secret，换票时改用 client_secret_basic');

    // 拼授权地址（文档 §5.2）
    const authUrl = new URL(as.authorization_endpoint);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', registration.client_id);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('code_challenge', challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('scope', 'mcp');

    step('请在浏览器完成登录与授权');
    console.error('');
    console.error(authUrl.toString());
    console.error('');
    info('提示：未登录会跳到 v.flomoapp.com/login，登录后点「继续」即可');
    if (opts.openBrowser) openBrowser(authUrl.toString());

    const { code } = await callback.promise;

    step('换取令牌 POST /oauth/token（authorization_code）');
    const fields = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: registration.client_id,
      code_verifier: verifier,
    };
    const headers = registration.client_secret
      ? {
          authorization: `Basic ${Buffer.from(`${registration.client_id}:${registration.client_secret}`).toString('base64')}`,
        }
      : {};
    const { data: token } = await formPost(as.token_endpoint, fields, headers);
    for (const k of ['access_token', 'refresh_token', 'expires_in']) {
      if (!token[k]) throw new Error(`换票响应缺少字段 ${k}`);
    }
    info(`token_type=${token.token_type} scope=${token.scope} expires_in=${token.expires_in}`);
    info(`refresh_token=${mask(token.refresh_token)}（${token.refresh_token.length} 字符）`);

    if (opts.verify) {
      step('验票 POST /mcp initialize（Bearer）');
      const res = await fetch(new URL('/mcp', opts.base), {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token.access_token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: PKG, version: '1.0' } },
        }),
      });
      const text = await res.text();
      if (!res.ok) throw new OAuthError(res.status, text, 'POST /mcp');
      const payload = parseRpcPayload(text);
      const serverInfo = payload?.result?.serverInfo;
      info(`server = ${serverInfo ? `${serverInfo.name} ${serverInfo.version}` : '未知'}，Mcp-Session-Id=${res.headers.get('mcp-session-id') || '无'}`);
    }

    // ---- 落盘：按 expires_in 算到期，留 60s 安全量（文档 §12.4）
    const now = Date.now();
    const expiresAt = new Date(now + Number(token.expires_in) * 1000 - 60_000);
    const credentials = {
      provider: 'flomo-mcp',
      issuer,
      resource,
      client_id: registration.client_id,
      client_name: opts.clientName,
      redirect_uri: redirectUri,
      scope: token.scope || 'mcp',
      token_type: token.token_type || 'Bearer',
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      expires_in: Number(token.expires_in),
      expires_at: expiresAt.toISOString(),
      obtained_at: new Date(now).toISOString(),
      registration_access_token: registration.registration_access_token,
      registration_client_uri: registration.registration_client_uri,
      note: 'refresh_token 不轮换，等同长期密钥，仅存本机 0600 文件；吊销用 POST /oauth/revoke（整条授权失效）',
    };

    step(`写入凭据 ${opts.out}`);
    saveAtomically(opts.out, credentials);
    info(`权限 600，大小 ${fs.statSync(opts.out).size} 字节`);

    console.error(`\n[${PKG}] ✅ 完成`);
    console.log(`refresh_token: ${token.refresh_token}`);
    console.log(`client_id:     ${registration.client_id}`);
    console.log(`access_token 到期：${expiresAt.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}（Asia/Shanghai）`);
    console.log(`凭据文件：${opts.out}`);
  } finally {
    callback.close();
  }
}

function mask(secret) {
  if (!secret || secret.length < 12) return '***';
  return `${secret.slice(0, 6)}…${secret.slice(-4)}`;
}

/** 先写临时文件再 rename，避免并发读到半成品 */
function saveAtomically(file, data) {
  const target = path.resolve(file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = path.join(path.dirname(target), `.${path.basename(target)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, target);
}

main().catch((err) => {
  const hint = [];
  if (err.code === 'invalid_client') hint.push('client_id 已注销或不存在，重新运行脚本会重新注册。');
  if (err.code === 'invalid_grant') hint.push('授权码已用过或已过期，请重新运行脚本走一遍浏览器授权。');
  if (err.code === 'invalid_request') hint.push('请求参数不完整，检查是否漏传 client_id / code_verifier。');
  fail(`${err.message}${hint.length ? `\n\n建议：${hint.join(' ')}` : ''}`);
});
