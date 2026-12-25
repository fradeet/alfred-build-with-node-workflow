# flomo MCP OAuth 认证文档：从发现到注销

本文档基于 2026\-12\-25 对 `https://flomoapp.com/mcp` 的逐接口实测整理（含浏览器登录授权、curl 换票、刷新、吊销、注销客户端全流程）。除特别标注「按标准推断」外，所有状态码、响应字段、错误文案均来自实测观测。授权前提：flomo PRO 及以上会员（登录页提示「连接 flomo 需要 PRO 及以上会员」）。

## 1\. 概览

flomo MCP 是一个受 OAuth 2\.1 保护的远程 MCP 资源服务器，认证由 `https://flomoapp.com` 同域提供，采用「资源元数据发现 → 动态客户端注册（DCR）→ 授权码 \+ PKCE（S256）→ access\_token / refresh\_token → Bearer 访问 /mcp」的路径，并支持 RFC 7592 客户端注销与 RFC 7009 令牌吊销。

- 仅一个 scope：`mcp`，没有读、写、按工具的细分授权，授权一次即拥有全部 11 个工具的访问权。

- 不是 OIDC：`/.well-known/openid-configuration` 返回 404，没有 `id_token`，没有 `prompt`、`nonce` 等 OIDC 参数。

- 认证载体只有 `Authorization: Bearer <token>` 请求头一种，不支持查询参数传令牌。

- 令牌端点响应带 `cache-control: no-store, no-transform, private`。

整体流程：

```text
① POST /mcp（无 token） → 401 + WWW-Authenticate: resource_metadata="…"
② GET  /.well-known/oauth-protected-resource      → resource、authorization_servers、scope
③ GET  /.well-known/oauth-authorization-server    → 各 endpoint、PKCE S256、grant 类型
④ POST /oauth/register                            → client_id（+ registration_access_token）
⑤ GET  /oauth/authorize?…                         → 302 v.flomoapp.com 登录/授权页 → 用户点「继续」
                                                     → 302 http://127.0.0.1:<port>/callback?code=…&iss=…&state=…
⑥ POST /oauth/token (authorization_code+PKCE)     → access_token + refresh_token + expires_in
⑦ POST /mcp  Authorization: Bearer <access_token> → initialize / tools/list …
⑧ POST /oauth/token (refresh_token)               → 新 access_token（refresh_token 不变）
⑨ POST /oauth/revoke                              → 整条授权族全部失效
⑩ DELETE /oauth/register?client_id=…              → 客户端注销
```

## 2\. 端点总表

|阶段|方法与地址|请求格式|认证方式|成功响应|
|---|---|---|---|---|
|未授权探针|`POST https://flomoapp.com/mcp`|JSON\-RPC|无|`401` \+ `WWW-Authenticate` 头|
|资源发现|`GET https://flomoapp.com/.well-known/oauth-protected-resource`|无|无|`200` JSON|
|授权服务器发现|`GET https://flomoapp.com/.well-known/oauth-authorization-server`|无|无|`200` JSON|
|动态注册客户端|`POST https://flomoapp.com/oauth/register`|`application/json`|无|`200` JSON，含 `client_id`|
|注销客户端|`DELETE https://flomoapp.com/oauth/register?client_id=…`|无|`Bearer <registration_access_token>`|`204` 空响应体|
|发起授权|`GET https://flomoapp.com/oauth/authorize?…`|URL 查询参数|无（依赖浏览器登录态）|`302` 至授权页，同意后 `302` 回 `redirect_uri?code=…`|
|换取令牌|`POST https://flomoapp.com/oauth/token`|`application/x-www-form-urlencoded`|公共客户端仅 `client_id`；机密客户端走 Basic|`200` JSON|
|刷新令牌|`POST https://flomoapp.com/oauth/token`|`application/x-www-form-urlencoded`|同上，且 `client_id` 必填|`200` JSON|
|吊销令牌|`POST https://flomoapp.com/oauth/revoke`|`application/x-www-form-urlencoded`|同上|`200` 空响应体|
|调用 MCP|`POST https://flomoapp.com/mcp`|JSON\-RPC 2\.0|`Bearer <access_token>`|`200`，JSON 或 SSE|

## 3\. 发现阶段

### 3\.1 未授权探针

不带 `Authorization` 访问 `/mcp`，响应：

```http
HTTP/1.1 401 Unauthorized
www-authenticate: Bearer resource_metadata="https://flomoapp.com/.well-known/oauth-protected-resource"
content-type: text/plain; charset=utf-8

no bearer token
```

带一个无效/已吊销的 Bearer 令牌则返回同样结构的 401，正文为 `invalid token`（14 字节，含换行）。客户端应读取 `WWW-Authenticate` 中的 `resource_metadata` 地址，进入下一步。

### 3\.2 资源元数据（RFC 9728）

`GET https://flomoapp.com/.well-known/oauth-protected-resource` 返回：

```json
{
  "resource": "https://flomoapp.com/mcp",
  "authorization_servers": ["https://flomoapp.com"],
  "scopes_supported": ["mcp"],
  "bearer_methods_supported": ["header"]
}
```

要点：`resource` 精确等于 MCP 地址；授权服务器就是 `https://flomoapp.com` 自身；只允许 `header` 方式携带令牌。路径后缀版本 `.well-known/oauth-protected-resource/mcp` 返回 404，只有无后缀地址可用。

### 3\.3 授权服务器元数据（RFC 8414）

`GET https://flomoapp.com/.well-known/oauth-authorization-server` 返回：

```json
{
  "authorization_endpoint": "https://flomoapp.com/oauth/authorize",
  "authorization_response_iss_parameter_supported": true,
  "code_challenge_methods_supported": ["S256"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "issuer": "https://flomoapp.com",
  "registration_endpoint": "https://flomoapp.com/oauth/register",
  "response_types_supported": ["code"],
  "revocation_endpoint": "https://flomoapp.com/oauth/revoke",
  "revocation_endpoint_auth_methods_supported": ["none", "client_secret_basic"],
  "scopes_supported": ["mcp"],
  "token_endpoint": "https://flomoapp.com/oauth/token",
  "token_endpoint_auth_methods_supported": ["none", "client_secret_basic"]
}
```

对照含义：

|字段|含义|
|---|---|
|`response_types_supported: ["code"]`|只有授权码模式，没有隐式模式|
|`code_challenge_methods_supported: ["S256"]`|PKCE 强制，只接受 S256，不接受 `plain`|
|`grant_types_supported`|授权码、刷新令牌；没有 `client_credentials`，没有设备码|
|`token_endpoint_auth_methods_supported`|公共客户端 `none` 与机密客户端 `client_secret_basic`（不支持 `client_secret_post`）|
|`revocation_endpoint_auth_methods_supported`|吊销端点同样支持 `none` 与 `client_secret_basic`|
|`authorization_response_iss_parameter_supported`|授权回调会带 `iss` 参数（RFC 9207），客户端应校验|
|`scopes_supported: ["mcp"]`|全站唯一 scope|

## 4\. 动态注册客户端（RFC 7591）

### 4\.1 请求

```bash
curl -sS -X POST https://flomoapp.com/oauth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "client_name": "my-pc-client",
    "redirect_uris": ["http://127.0.0.1:39201/callback"],
    "grant_types": ["authorization_code", "refresh_token"],
    "response_types": ["code"],
    "token_endpoint_auth_method": "none",
    "scope": "mcp"
  }'
```

字段说明：

|字段|必填|实测行为|
|---|---|---|
|`redirect_uris`|是|缺失时返回 `400 {"error":"invalid_request","error_description":"redirect_uris required"}`；支持 `http://127.0.0.1:<port>/callback` 回环地址|
|`client_name`|否|仅展示用，会原样返回|
|`grant_types` / `response_types`|否|不传时服务器默认给 `authorization_code`、`refresh_token` 与 `code`|
|`token_endpoint_auth_method`|否|`none`（默认，公共客户端）或 `client_secret_basic`（机密客户端）|
|`scope`|否|给 `mcp`|

### 4\.2 响应（公共客户端）

```json
{
  "client_id": "e840baff-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "client_id_issued_at": 1798203709,
  "client_name": "lifecycle-probe",
  "contacts": [],
  "grant_types": ["authorization_code", "refresh_token"],
  "redirect_uris": ["http://127.0.0.1:39201/callback"],
  "registration_access_token": "（64 位十六进制，仅注册时返回）",
  "registration_client_uri": "https://flomoapp.com/oauth/register?client_id=e840baff-…",
  "response_types": ["code"],
  "scope": "mcp",
  "token_endpoint_auth_method": "none"
}
```

### 4\.3 公共客户端与机密客户端

- `token_endpoint_auth_method: none`：不发 `client_secret`，安全性完全依赖 PKCE，适合桌面端、本机脚本。

- `token_endpoint_auth_method: client_secret_basic`：响应多出 `client_secret` 与 `client_secret_expires_at: 0`（0 表示不过期）；token 端点需用 HTTP Basic `client_id:client_secret`。

- 两种方式都会返回：`client_id`（UUID）、`client_id_issued_at`（Unix 秒）、`registration_access_token`、`registration_client_uri`。后两者用于后续管理（DELETE）客户端，丢失后只能重新注册。

### 4\.4 注销客户端（RFC 7592）

```bash
curl -sS -i -X DELETE 'https://flomoapp.com/oauth/register?client_id=<client_id>' \
  -H 'Authorization: Bearer <registration_access_token>'
```

- 成功：`204 No Content`。

- 注销后：用该 `client_id` 调 `/oauth/token`（任何 grant）返回 `400 {"error":"invalid_client","error_description":"unknown client_id"}`。

- 注意：`GET /oauth/authorize?client_id=<已注销ID>…` 仍会返回 `302` 跳到 `v.flomoapp.com` 授权页（参数原样转发），`authorize` 端点本身不校验 client\_id，校验发生在网页 SPA 内部。脚本不能只凭「authorize 返回 302」判断客户端是否有效。

## 5\. 授权阶段

### 5\.1 生成 PKCE 与 state

```bash
verifier=$(openssl rand -hex 32)   # 64 位十六进制
challenge=$(printf '%s' "$verifier" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')
state=$(openssl rand -hex 16)
```

### 5\.2 拼装授权地址

```text
https://flomoapp.com/oauth/authorize
  ?response_type=code
  &client_id=<client_id>
  &redirect_uri=http%3A%2F%2F127.0.0.1%3A39201%2Fcallback
  &code_challenge=<challenge>
  &code_challenge_method=S256
  &state=<state>
  &scope=mcp
```

|参数|必需|说明|
|---|---|---|
|`response_type`|是|固定 `code`|
|`client_id`|是|注册拿到的 UUID|
|`redirect_uri`|是|必须与注册时完全一致|
|`code_challenge`|是|S256 后的 verifier|
|`code_challenge_method`|是|`S256`|
|`state`|建议|原样回传，客户端必须核对，防 CSRF|
|`scope`|否|`mcp`|

### 5\.3 服务端行为与用户操作

1. `GET /oauth/authorize?...` 返回 `302 Found`，`Location` 指向 `https://v.flomoapp.com/integration/grant?flow_id=<uuid>`；实际上带全参数时 `Location` 会把 `client_id`、`code_challenge`、`code_challenge_method`、`flow_id`、`redirect_uri`、`response_type`、`state` 一并带到该地址。

2. 未登录时网页继续跳到 `https://v.flomoapp.com/login?from=mcp`，登录页支持「手机号 / 邮箱 \+ 密码 \+ 图形验证码」与「微信登录」。

3. 登录后进入授权确认页，显示授权信息，用户点击「继续」完成同意。

4. 浏览器被 `302` 回调到 `redirect_uri`，实测收到的查询参数：

```text
http://127.0.0.1:39201/callback?code=0f4f4ab52f97690a126302f4b11b85b3ae759fe7704728dadbeb765ce4c2a13a&iss=https%3A%2F%2Fflomoapp.com&state=VcRpZcDFJAI7ZsFSyFBLag
```

- `code`：64 位十六进制一次性授权码。

- `iss`：固定 `https://flomoapp.com`，客户端应校验它等于授权服务器 issuer。

- `state`：原样回传，客户端比对本地值。

- 授权码一次性：实测 21:06:21 收到 code，21:06:33 用其成功换票；21:06:35 用同一个 code 再次换票返回 `400 {"error":"invalid_grant","error_description":"authorization code already used"}`。授权码有效期本次未测到上限（12 秒内有效）。

## 6\. 换取令牌

### 6\.1 请求

```bash
curl -sS -X POST https://flomoapp.com/oauth/token \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'grant_type=authorization_code' \
  --data-urlencode 'code=<授权码>' \
  --data-urlencode 'redirect_uri=http://127.0.0.1:39201/callback' \
  --data-urlencode 'client_id=<client_id>' \
  --data-urlencode 'code_verifier=<verifier>'
```

### 6\.2 成功响应

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.（321 字符 JWT）",
  "expires_in": 3600,
  "refresh_token": "822d88…（64 位十六进制）",
  "scope": "mcp",
  "token_type": "Bearer"
}
```

响应没有 `refresh_token` 的过期字段，也没有 `id_token`。

### 6\.3 access\_token 结构

- 320 余字符的 JWT，头部 `{"alg":"HS256","typ":"JWT"}`，签名 43 字符（HMAC\-SHA256 URL\-safe Base64）。

- 载荷字段：

|字段|示例/说明|
|---|---|
|`iss`|`flomo-mcp`|
|`sub`|用户数字 ID（与 `uid` 相同）|
|`uid`|用户数字 ID|
|`gid`|分组/空间数字 ID|
|`cid`|签发该令牌的 `client_id`|
|`jti`|32 位十六进制随机 ID，每次签发都变|
|`iat`|签发时间 Unix 秒|
|`exp`|到期时间 Unix 秒，恒有 `exp - iat = 3600`|

### 6\.4 refresh\_token 结构

- 64 位十六进制字符串，不透明随机值（非 JWT），响应中无任何刷新令牌有效期信息。

### 6\.5 换取令牌的实测错误

|场景|HTTP|响应体|
|---|---|---|
|缺 `code_verifier`|400|`{"error":"invalid_request","error_description":"code and code_verifier are required"}`|
|code 无效/伪造|400|`{"error":"invalid_grant","error_description":"invalid authorization code"}`|
|code 已被使用|400|`{"error":"invalid_grant","error_description":"authorization code already used"}`|
|`client_id` 是已注销/不存在的值|400|`{"error":"invalid_client","error_description":"unknown client_id"}`|

## 7\. 使用 access\_token 调用 MCP

`POST https://flomoapp.com/mcp`，请求头：

```http
Authorization: Bearer <access_token>
Content-Type: application/json
Accept: application/json, text/event-stream
```

`initialize` 请求体与响应（SSE 形式）：

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"lifecycle-probe","version":"1.0"}}}
```

```text
HTTP/1.1 200 OK
Mcp-Session-Id: XH4X7IQFXF7NNM33XYXPFH6HYO
content-type: text/event-stream

event: message
data: {"jsonrpc":"2.0","id":1,"result":{"capabilities":{"resources":{},"tools":{}},"protocolVersion":"2025-03-26","serverInfo":{"name":"flomo-mcp","version":"1.0.0"}}}
```

后续请求带 `Mcp-Session-Id` 头：`notifications/initialized` 返回 `202` 空响应；`tools/list` 返回 `200`，共 11 个工具：`get_daily_review`、`get_format_guide`、`get_tag_guide`、`memo_batch_get`、`memo_create`、`memo_recommended`、`memo_search`、`memo_update`、`tag_rename`、`tag_search`、`tag_tree`。

无效/已吊销/过期令牌统一返回：

```http
HTTP/1.1 401 Unauthorized
www-authenticate: Bearer resource_metadata="https://flomoapp.com/.well-known/oauth-protected-resource"
content-type: text/plain; charset=utf-8

invalid token
```

## 8\. 刷新令牌

### 8\.1 请求

```bash
curl -sS -X POST https://flomoapp.com/oauth/token \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'grant_type=refresh_token' \
  --data-urlencode 'refresh_token=<refresh_token>' \
  --data-urlencode 'client_id=<client_id>'
```

### 8\.2 响应与实测行为

响应字段与首次换票完全一致：`access_token`、`expires_in`（3600）、`refresh_token`、`scope`（mcp）、`token_type`（Bearer）。

实测关键点（21:07:02 第一次刷新、21:07:25 第二次刷新）：

- **refresh\_token 不轮换**：两次刷新返回的 `refresh_token` 与最初拿到的那一个完全相同；同一个 refresh\_token 可以连续、反复使用。

- **只有 access\_token 轮换**：每次刷新得到新 JWT，`jti`、`iat`、`exp` 全变，`exp = 刷新时刻 + 3600`；`sub`、`uid`、`gid`、`cid`、`iss` 不变。

- **旧 access\_token 不会因刷新而作废**：刷新后用旧 AT 调 `/mcp` 仍返回 `200`，直到它自身的 `exp` 到期。

- **`client_id`**** 必填且必须与签发时一致**：不传返回 `400 {"error":"invalid_request","error_description":"client_id is required"}`；传错返回 `400 {"error":"invalid_client","error_description":"unknown client_id"}`。

- 无效/已吊销的 refresh\_token：`400 {"error":"invalid_grant","error_description":"invalid refresh token"}`。

### 8\.3 刷新失败的处置

`invalid_grant` 表示该 refresh\_token 已失效（被吊销、授权被断开或客户端被删除）。此时没有自愈路径，只能重新走第 5 章浏览器授权。

## 9\. 吊销令牌（RFC 7009）

### 9\.1 请求

```bash
curl -sS -X POST https://flomoapp.com/oauth/revoke \
  --data-urlencode 'token=<access_token 或 refresh_token>' \
  --data-urlencode 'client_id=<client_id>'
```

对无效、未知的 token 也返回 `200` 空响应体（幂等，不区分存在与否）。

### 9\.2 实测影响：吊销粒度是整条授权

实验步骤：授权族中有 AT0（最早）、AT2（最新）、RT0（唯一 refresh\_token），仅对「已过期的旧 AT0」调用一次 revoke。

|观测对象|吊销 AT0 之前|吊销 AT0 之后|
|---|---|---|
|AT0 调 `/mcp`|200|`401 invalid token`|
|AT2（最新 AT）调 `/mcp`|200|`401 invalid token`|
|RT0 刷新|200|`400 invalid_grant: invalid refresh token`|

结论：`/oauth/revoke` 哪怕只传一个旧 access\_token，也会让同一条授权下的全部 access\_token 和 refresh\_token 同时失效。吊销后无法靠刷新恢复，必须用户重新授权。

flomo 网页版「设置 → MCP / API → MCP → 已连接 → 断开」是同一效果的用户侧入口（官方文档说明可对单次授权断开或全部断开）。

## 10\. 注销客户端与收尾

推荐清理顺序：

1. 对任一令牌调用 `POST /oauth/revoke`，确认 `/mcp` 已返回 `401`。

2. 调用 `DELETE /oauth/register?client_id=…`（Bearer `registration_access_token`），确认 `204`。

3. 删除本地保存的 refresh\_token、pkce 临时文件；若中转（如文档）里写过 access\_token，一并清除。

4. 若 flomo 设置页的「已连接」里仍显示该应用，点「断开」确认。

实测：步骤 1 之后所有令牌立即失效；步骤 2 之后对同一 `client_id` 的刷新返回 `invalid_client: unknown client_id`。两步互不依赖：只 revoke 不 DELETE，client 仍存在但授权族已死；只 DELETE 不 revoke，已签发令牌可能仍有效直到过期（未专门实测，建议先 revoke）。

## 11\. 实测完整时间线（2026\-12\-25）

|时间（UTC\+8）|步骤|结果|
|---|---|---|
|21:01|`POST /oauth/register`（client\_name=lifecycle\-probe，none 认证）|200，拿到 `client_id`，回调固定 `http://127.0.0.1:39201/callback`|
|21:05|浏览器打开授权 URL|未登录 → `v.flomoapp.com/login?from=mcp`|
|21:06:21|用户登录并点「继续」|回调收 `code` \+ `iss` \+ `state`|
|21:06:33|`POST /oauth/token` 换票|200，`expires_in: 3600`|
|21:06:35|同 code 再次换票|400 `authorization code already used`|
|21:06:40|带 AT0 调 `/mcp` initialize 与 tools/list|200，SSE，11 个工具|
|21:07:02|刷新 \#1|200，新 AT，同 RT；旧 AT0 仍 200|
|21:07:02|刷新不带 client\_id / 带错误 client\_id|`invalid_request` / `invalid_client`|
|21:07:25|刷新 \#2|200，新 AT，同 RT|
|21:08|`POST /oauth/revoke` 吊销旧 AT0|200；AT0、AT2 均 401，RT0 报 invalid refresh token|
|21:08|`DELETE /oauth/register?client_id=…`|204；刷新报 unknown client\_id|

清理情况：测试客户端已 revoke \+ DELETE，本地临时凭据文件已删除，回调监听已停止。

## 12\. 客户端实现建议（针对刷新与令牌交接）

1. **把 refresh\_token 当成长期静态密钥保管**：它不轮换，泄露后持续可用，直到用户断开或调用 revoke。只存于个人电脑的安全存储（系统钥匙串、权限 600 文件，或 mcporter vault 配合 `MCPORTER_VAULT_PASSWORD` 加密）；不要写入飞书文档等中转。

2. **轮换只针对 access\_token**：按 TTL 3600 秒提前刷新，建议剩余 30%–50%（约 18–25 分钟）时换新；旧 AT 在自身到期前仍可用，提前刷新不会影响在途请求。

3. **单实例加锁 \+ 原子落盘**：刷新时写临时文件再 rename；同一份令牌不要被两个进程并发刷新，避免交接过程中读到半成品。

4. **刷新前检查时钟**：以响应 `expires_in` 而不是本地假设计算到期时间，`expires_at = 本地时间 + expires_in - 60s 安全量`。

5. **错误处理分流**：刷新返回 `invalid_grant` 或 `/mcp` 持续 `401 invalid token` → 停止重试，标记需要重新浏览器授权；网络错误按指数退避重试，不要高频重放刷新。

6. **令牌交接**：中转里只写 `access_token` \+ `expires_at`；读取端在 `expires_at` 过期后不再使用，并等待下一轮刷新写入。吊销是整条授权级，误吊销后无法靠刷新恢复。

7. **scope 只有一个**：`mcp`，无法按工具粒度最小化权限；本方案里任何持有有效 access\_token 的一方都能调用全部 11 个工具（含写入、重命名标签），中转通道需要按敏感数据对待，可再加一层加密。

## 13\. 与标准/最佳实践的差异与未测项

- **refresh\_token 不轮换**：OAuth 2\.1 / RFC 9700 对公共客户端建议每次刷新都轮换 refresh\_token 并做重放检测，flomo 未采用；同一个 RT 可无限次刷新（实测连续两次成功，RT 始终不变）。

- **吊销是授权级**：不是单令牌级，传旧 AT 也会连带作废最新 AT 与 RT。

- **authorize 端点不校验 client\_id**：仅浏览器端 SPA 校验，不适合用 authorize 状态判断客户端是否有效。

- **动态注册无需任何认证**：任何客户端都可注册拿到 client\_id，client\_id 不能作为身份凭证。

- **未直接观测到的项**：

    - access\_token 到期瞬间的 401 行为：本次实测在 AT 到期前（约 22:07）就执行了吊销，未观察到自然过期；但 JWT 的 `exp - iat = 3600` 与 `expires_in: 3600` 一致，客户端应按此实现。

    - 授权码有效期：本次 12 秒内成功使用，未测上限。

    - refresh\_token 的绝对有效期、闲置过期策略：响应无该字段，本次持续约 1 分钟多次使用正常。

    - 动态注册的客户端数量、频率上限。

- **个人 Token 方式**：flomo 另提供静态个人 Token 供不支持浏览器授权的工具使用（设置 → MCP / API → MCP → 添加其他应用 → Token 连接 → Token 列表），同样走 `Authorization: Bearer` 访问 `/mcp`，但它不属于本文 OAuth 生命周期，不参与注册、刷新与 revoke。

## 14\. 附录：错误响应速查

|位置|HTTP|error|error\_description / 正文|
|---|---|---|---|
|`/mcp` 无 Authorization|401|—|正文 `no bearer token`|
|`/mcp` 令牌无效/过期/被吊销|401|—|正文 `invalid token`|
|`/oauth/register` 缺 redirect\_uris|400|`invalid_request`|`redirect_uris required`|
|`/oauth/token` 缺 code\_verifier|400|`invalid_request`|`code and code_verifier are required`|
|`/oauth/token` 伪造/不存在 code|400|`invalid_grant`|`invalid authorization code`|
|`/oauth/token` 复用 code|400|`invalid_grant`|`authorization code already used`|
|`/oauth/token` 刷新缺 client\_id|400|`invalid_request`|`client_id is required`|
|`/oauth/token` 未知/已注销 client\_id|400|`invalid_client`|`unknown client_id`|
|`/oauth/token` 无效/已吊销 refresh\_token|400|`invalid_grant`|`invalid refresh token`|
|`/.well-known/openid-configuration`|404|—|`404 page not found`|
|`/.well-known/oauth-protected-resource/mcp`|404|—|无|

> （注：部分内容由豆包工作 AI 生成）
