# pages.dric.fun

一个跑在 Cloudflare Workers 上的个人站点：留言存 **D1**，文件存 **R2**，页面用 **Astro** 服务端渲染。

- 框架：Astro 7（`output: "server"`）
- 适配器：`@astrojs/cloudflare` 15
- 配置：`cloudflare.config.ts`（新的 Cloudflare 配置格式，**不是** `wrangler.jsonc`）
- CLI：`cf`（Cloudflare 官方 CLI）

## 功能

| 页面 / 接口 | 说明 |
| --- | --- |
| `/` | 首页，展示留言列表与文件柜 |
| `POST /api/messages` | 写入一条留言到 D1 |
| `POST /api/upload` | 上传文件到 R2（单文件 25MB 上限） |
| `GET /files/<key>` | 从 R2 回读文件，带 ETag 与长缓存 |

> 当前没有鉴权：任何访问者都能发留言、上传文件。要公开上线，建议先加一道保护（见文末「后续可做」）。

## 目录结构

```
cloudflare.config.ts        # Worker 名称、D1 / R2 绑定、自定义域名
astro.config.mjs            # Astro + Cloudflare adapter
migrations/0001_init.sql    # D1 建表迁移
src/pages/
  index.astro               # 首页（读 D1 + 列 R2）
  api/messages.ts           # 写留言
  api/upload.ts             # 上传文件
  files/[...key].ts         # 读文件
```

## 本地开发

```bash
npm install
npm run dev          # http://localhost:4321
```

本地运行时，D1 / R2 / KV 都由 workerd 在 `.cloudflare/state/` 下模拟，不需要联网也不需要账号。

**首次本地运行需要先建表**，否则首页会显示「数据库还没初始化」：

```bash
npx cf d1 migrations apply <D1_DATABASE_ID> --local
```

注意：本地 D1 的存储文件是按**数据库 ID** 做哈希命名的。如果 `cloudflare.config.ts` 里没填 `id`，本地 dev 和 migrations 用的就不是同一个库，会一直提示没建表。所以下面的部署流程里「把 ID 填回配置」这一步不能跳。

## 部署

下面是完整流程，按顺序执行即可。命令都在项目根目录跑。

### 0. 前置条件

1. **Node.js 20+**（`node -v` 确认）
2. 一个 Cloudflare 账号
3. **`dric.fun` 这个域名已经托管在同一个 Cloudflare 账号下**
   —— 判断方法：登录 Cloudflare 控制台 → 左侧 **Websites**，列表里能看到 `dric.fun`，且状态是 Active。
   - 看不到的话，先「Add a site」把域名加进来，然后到你的域名注册商那里把 **NS 记录**改成 Cloudflare 给你的两个地址，等生效（几分钟到几小时）。
   - 这一步不做，最后 `pages.dric.fun` 绑不上去，会报域名不在 zone 里。

### 1. 登录 Cloudflare

```bash
npx cf auth login
```

会打印一个链接，在浏览器里打开、点授权即可。登录状态会保存在本机，后面命令都不用再登录。

确认：

```bash
npx cf auth scopes
```

### 2. 创建 D1 数据库

```bash
npx cf d1 create dric-fun-db
```

把输出里的 **`uuid`（database_id）** 复制下来，填进 `cloudflare.config.ts`：

```ts
env: {
  DB: bindings.d1({ name: "dric-fun-db", id: "粘贴这里" }),
  FILES: bindings.r2({ name: "dric-fun-files" }),
},
```

### 3. 创建 R2 存储桶

```bash
npx cf r2 buckets create dric-fun-files
```

R2 需要在控制台先「Enable R2」一次（免费额度内不收费，但开通时要绑支付方式）。

### 4. 建表

```bash
# 线上库
npx cf d1 migrations apply <D1_DATABASE_ID>

# 本地库（想在本地 dev 里看到数据就跑这条）
npx cf d1 migrations apply <D1_DATABASE_ID> --local
```

`<D1_DATABASE_ID>` 就是第 2 步的 uuid。想核对已执行的迁移：

```bash
npx cf d1 migrations list <D1_DATABASE_ID>
```

### 5. 部署

```bash
npm run deploy
```

这条命令等价于 `cf deploy`，它会自动：

1. 调用 `astro build` 构建
2. 上传 Worker 与静态资源
3. 按 `cloudflare.config.ts` 绑定 D1 / R2 / KV

只想先检查构建和配置、不真正上传：

```bash
npm run deploy:dry
```

### 6. 绑定域名 `pages.dric.fun`

绑定写在 `cloudflare.config.ts` 里，部署时会自动生效：

```ts
domains: [{ hostname: "pages.dric.fun", production: true, previews: false }],
```

前提是第 0 步的 zone 条件满足。部署成功后 Cloudflare 会自动：

- 添加一条指向该 Worker 的 DNS 记录
- 签发并续期 SSL 证书（通常几分钟内生效）

访问 <https://pages.dric.fun> 验证。

如果部署时报域名相关错误，检查两点：

- `dric.fun` 是否在当前账号的 Websites 列表里且状态 Active
- 这个子域名是否已经被别的 Worker / Pages 项目占用（同一个 hostname 不能绑两个 Worker）

### 7. 部署后验证清单

```bash
curl -I https://pages.dric.fun                 # 200
curl -X POST https://pages.dric.fun/api/messages \
  -H 'content-type: application/json' \
  -d '{"name":"test","content":"hello"}'
```

再刷新首页，应该能看到这条留言、并且能上传一个小文件。

## 免费额度

个人站基本碰不到上限，具体数字以 Cloudflare 官网当期政策为准：

| 资源 | 免费额度（量级） |
| --- | --- |
| Workers | 10 万请求 / 天 |
| D1 | 5GB 存储、500 万行读 / 天 |
| R2 | 10GB 存储，**读操作与出口流量免费** |
| KV（Astro sessions 自动使用） | 10 万读 / 天 |

> Astro 会自动加一个名为 `SESSION` 的 KV 绑定用于会话，部署时自动创建，不用手动管。

## 常见问题

**`Found \`wrangler.jsonc\` but no \`cloudflare.config.ts\``**
新版适配器不再读 wrangler 配置。本项目已使用 `cloudflare.config.ts`，别照着旧教程加 `wrangler.jsonc`。

**首页显示「数据库还没初始化」**
迁移没跑，或者 `cloudflare.config.ts` 里的 `id` 与实际数据库不一致。重跑第 4 步。

**上传报错 / 404**
确认 R2 桶已创建且名字与配置里的 `dric-fun-files` 一致，并已在账号里开通 R2。

**域名打不开但 workers.dev 能打开**
说明 Worker 本身正常，是自定义域名没绑好。回第 6 步检查 zone。

## 后续可做

- 后台管理页 + 访问密码，限制留言与上传
- 留言分页、删除
- R2 图片直出加 `cf.image` 变换
- GitHub Actions 推送即部署（`cf deploy` 支持用 `CLOUDFLARE_API_TOKEN` 免交互）
